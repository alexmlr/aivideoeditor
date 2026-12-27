-- Créditos avulsos: o gestor compra créditos a mais, sem trocar de plano. Digita um valor ou usa um dos botões prontos;
-- o preço do crédito, os botões, o mínimo, o máximo e a validade são do admin (tela Planos). Pagamento único pelo
-- Asaas (reais) ou Stripe (dólar); os créditos entram quando o gateway confirma.

alter table public.creditos_lotes drop constraint creditos_lotes_origem_check;
alter table public.creditos_lotes add constraint creditos_lotes_origem_check
  check (origem in ('plano', 'bonus', 'manual', 'compra'));
alter table public.creditos_movimentos drop constraint creditos_movimentos_origem_check;
alter table public.creditos_movimentos add constraint creditos_movimentos_origem_check
  check (origem in ('plano', 'bonus', 'manual', 'compra'));

create table public.creditos_venda_config (
  id boolean primary key default true check (id),
  ativo boolean not null default true,
  -- preço de 1 crédito; vazio em dólar = não vende fora do Brasil
  preco_brl numeric(10, 4) not null default 0.10 check (preco_brl between 0.0001 and 1000),
  preco_usd numeric(10, 4) check (preco_usd between 0.0001 and 1000),
  -- botões prontos e limites, em unidades inteiras da moeda
  botoes_brl int[] not null default '{20,50,100}' check (cardinality(botoes_brl) <= 8 and 0 < all (botoes_brl)),
  botoes_usd int[] not null default '{10,20,50}' check (cardinality(botoes_usd) <= 8 and 0 < all (botoes_usd)),
  -- o Asaas não cobra menos de R$ 5
  minimo_brl int not null default 10 check (minimo_brl >= 5),
  minimo_usd int not null default 5 check (minimo_usd >= 1),
  maximo int not null default 5000 check (maximo between 1 and 1000000),
  -- vazio = os créditos comprados não vencem
  validade_meses int check (validade_meses between 1 and 120)
);
insert into public.creditos_venda_config default values;
alter table public.creditos_venda_config enable row level security;
create policy "creditos_venda_config: logados leem" on public.creditos_venda_config for select to authenticated using (true);
create policy "creditos_venda_config: só admin muda" on public.creditos_venda_config for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.creditos_venda_config from anon, authenticated;
grant select, update on public.creditos_venda_config to authenticated;
grant select on public.creditos_venda_config to service_role;

create table public.creditos_compras (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  usuario_id uuid references public.profiles (id) on delete set null,
  gateway text not null check (gateway in ('asaas', 'stripe')),
  moeda text not null check (moeda in ('BRL', 'USD')),
  -- na moeda, em centavos
  valor int not null check (valor > 0),
  -- o mesmo em centavos de real, para o Analytics
  preco_brl int not null check (preco_brl > 0),
  creditos int not null check (creditos > 0),
  situacao text not null default 'aberto' check (situacao in ('aberto', 'pago', 'cancelado', 'estornado')),
  -- código da cobrança no gateway
  gateway_id text check (char_length(gateway_id) <= 200),
  url text check (char_length(url) <= 1000),
  meio text check (meio in ('pix', 'boleto', 'cartao')),
  pago_em timestamptz,
  lote_id bigint
);
create index creditos_compras_org_idx on public.creditos_compras (organizacao_id, criado_em desc);
create index creditos_compras_pago_idx on public.creditos_compras (pago_em) where pago_em is not null;
alter table public.creditos_compras enable row level security;
create policy "creditos_compras: membros e admin leem" on public.creditos_compras for select to authenticated
  using ((select public.is_admin()) or public.eh_membro(organizacao_id));
revoke all on public.creditos_compras from anon, authenticated;
grant select on public.creditos_compras to authenticated;
grant select, insert, update on public.creditos_compras to service_role;

-- Pedido de compra (chamada pela Edge Function "pagamento", com o usuário já autenticado por ela). p_valor em centavos.
create function public.creditos_compra_criar(p_usuario uuid, p_organizacao uuid, p_valor int, p_moeda text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cfg public.creditos_venda_config;
  v_org public.organizacoes;
  v_preco numeric;
  v_minimo int;
  v_creditos int;
  v_brl int;
  v_id uuid;
begin
  if p_moeda is null or p_moeda not in ('BRL', 'USD') then
    raise exception 'Moeda inválida.';
  end if;
  select * into v_org from public.organizacoes where id = p_organizacao;
  if not found then
    raise exception 'Organização não encontrada.';
  end if;
  if not exists (
    select 1 from public.organizacao_membros m join public.profiles p on p.id = m.usuario_id
    where m.organizacao_id = p_organizacao and m.usuario_id = p_usuario and m.papel = 'gestor' and p.ativo
  ) then
    raise exception 'Só o gestor pode comprar créditos.' using errcode = '42501';
  end if;
  select * into v_cfg from public.creditos_venda_config;
  v_preco := case p_moeda when 'BRL' then v_cfg.preco_brl else v_cfg.preco_usd end;
  if not v_cfg.ativo or v_preco is null then
    raise exception 'A compra de créditos avulsos não está disponível no momento.';
  end if;
  v_minimo := case p_moeda when 'BRL' then v_cfg.minimo_brl else v_cfg.minimo_usd end;
  if p_valor is null or p_valor < v_minimo * 100 or p_valor > v_cfg.maximo * 100 then
    raise exception 'O valor precisa ficar entre % e %.', v_minimo, v_cfg.maximo;
  end if;
  -- igual a creditosPorValor (src/lib/creditosVenda.ts)
  v_creditos := floor(p_valor / 100.0 / v_preco);
  if v_creditos <= 0 then
    raise exception 'Valor baixo demais.';
  end if;
  v_brl := case when p_moeda = 'BRL' then p_valor else round(p_valor * (select dolar from public.cobranca_config))::int end;
  insert into public.creditos_compras (organizacao_id, usuario_id, gateway, moeda, valor, preco_brl, creditos)
  values (p_organizacao, p_usuario, case p_moeda when 'BRL' then 'asaas' else 'stripe' end, p_moeda, p_valor, v_brl, v_creditos)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'valor', p_valor, 'creditos', v_creditos,
    'organizacao_nome', v_org.nome, 'organizacao_tipo', v_org.tipo);
end;
$$;

-- A cobrança de uma compra mudou no gateway. Pago: os créditos entram. Estornado: sai o que ainda não foi usado.
create function public.creditos_compra_registrar(
  p_compra uuid, p_gateway text, p_situacao text, p_gateway_id text, p_meio text, p_pago_em timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.creditos_compras;
  v_meses int;
  v_lote bigint;
  v_sobra numeric;
begin
  if p_situacao not in ('pago', 'cancelado', 'estornado') then
    raise exception 'Situação inválida: %', p_situacao;
  end if;
  select * into v_c from public.creditos_compras where id = p_compra and gateway = p_gateway for update;
  if not found then
    return jsonb_build_object('ignorado', true);
  end if;
  perform pg_advisory_xact_lock(hashtextextended('creditos:' || v_c.organizacao_id::text, 0));

  -- pagamento de um pedido que tinha sido cancelado ainda vale: o dinheiro entrou
  if p_situacao = 'pago' and v_c.situacao in ('aberto', 'cancelado') then
    select validade_meses into v_meses from public.creditos_venda_config;
    insert into public.creditos_lotes (organizacao_id, origem, quantidade, restante, expira_em)
    values (v_c.organizacao_id, 'compra', v_c.creditos, v_c.creditos,
            case when v_meses is not null then now() + make_interval(months => v_meses) end)
    returning id into v_lote;
    insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id)
    values (v_c.organizacao_id, v_lote, 'entrada', 'compra', v_c.creditos, 'Compra de créditos', v_c.usuario_id);
    update public.creditos_compras set situacao = 'pago', pago_em = coalesce(p_pago_em, now()), meio = p_meio,
      gateway_id = coalesce(p_gateway_id, gateway_id), lote_id = v_lote where id = v_c.id;
  elsif p_situacao = 'estornado' and v_c.situacao = 'pago' then
    select restante into v_sobra from public.creditos_lotes where id = v_c.lote_id for update;
    if v_sobra > 0 then
      update public.creditos_lotes set restante = 0 where id = v_c.lote_id;
      insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao)
      values (v_c.organizacao_id, v_c.lote_id, 'ajuste', 'compra', -v_sobra, 'Compra estornada');
    end if;
    update public.creditos_compras set situacao = 'estornado' where id = v_c.id;
  elsif p_situacao = 'cancelado' and v_c.situacao = 'aberto' then
    update public.creditos_compras set situacao = 'cancelado' where id = v_c.id;
  end if;
  return jsonb_build_object('compra', v_c.id);
end;
$$;

-- Vendas de créditos avulsos no período (datas no horário de Brasília), para o Analytics. Valores em centavos de real.
create function public.analytics_creditos(p_de date, p_ate date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_de timestamptz := p_de::timestamp at time zone 'America/Sao_Paulo';
  v_ate timestamptz := (p_ate + 1)::timestamp at time zone 'America/Sao_Paulo';
  v_r jsonb;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 731 then
    raise exception 'Período inválido.';
  end if;

  with pagas as (
    select c.*, (c.pago_em at time zone 'America/Sao_Paulo')::date as dia
    from public.creditos_compras c where c.situacao = 'pago' and c.pago_em >= v_de and c.pago_em < v_ate
  ),
  orgs as (
    select o.id, o.tipo,
      coalesce(o.nome, (select coalesce(p.nome, p.email) from public.organizacao_membros m join public.profiles p on p.id = m.usuario_id
                        where m.organizacao_id = o.id and m.papel = 'gestor' limit 1)) as nome
    from public.organizacoes o where o.id in (select organizacao_id from public.creditos_compras)
  )
  select jsonb_build_object(
    'total', coalesce((select sum(preco_brl) from pagas), 0),
    'vendas', (select count(*) from pagas),
    'creditos', coalesce((select sum(creditos) from pagas), 0),
    'compradores', (select count(distinct organizacao_id) from pagas),
    -- compraram mais de uma vez, contando compras anteriores ao período
    'recorrentes', (select count(*) from (
        select c.organizacao_id from public.creditos_compras c
        where c.situacao = 'pago' and c.pago_em < v_ate and c.organizacao_id in (select organizacao_id from pagas)
        group by c.organizacao_id having count(*) > 1) x),
    'anterior', coalesce((select sum(c.preco_brl) from public.creditos_compras c
        where c.situacao = 'pago' and c.pago_em >= v_de - (v_ate - v_de) and c.pago_em < v_de), 0),
    'abertas', (select count(*) from public.creditos_compras where situacao = 'aberto' and criado_em >= v_de and criado_em < v_ate),
    'estornos', (select count(*) from public.creditos_compras where situacao = 'estornado' and criado_em >= v_de and criado_em < v_ate),
    'dias', coalesce((select jsonb_agg(x) from (select dia, sum(preco_brl) as valor, count(*) as vendas from pagas group by dia order by dia) x), '[]'),
    'valores', coalesce((select jsonb_agg(x) from (
        select moeda, valor, count(*) as vendas, sum(preco_brl) as total from pagas group by moeda, valor
        order by count(*) desc, sum(preco_brl) desc limit 10) x), '[]'),
    'meios', coalesce((select jsonb_agg(x) from (
        select meio, count(*) as vendas, sum(preco_brl) as total from pagas group by meio order by sum(preco_brl) desc) x), '[]'),
    'quem', coalesce((select jsonb_agg(x) from (
        select o.id, o.nome, o.tipo, count(*) as vendas, sum(p.preco_brl) as total, sum(p.creditos) as creditos, max(p.pago_em) as ultima
        from pagas p join orgs o on o.id = p.organizacao_id group by o.id, o.nome, o.tipo order by sum(p.preco_brl) desc limit 20) x), '[]'),
    'ultimas', coalesce((select jsonb_agg(x) from (
        select p.id, o.nome, p.moeda, p.valor, p.creditos, p.meio, p.pago_em
        from pagas p join orgs o on o.id = p.organizacao_id order by p.pago_em desc limit 20) x), '[]')
  ) into v_r;
  return v_r;
end;
$$;

revoke execute on function public.creditos_compra_criar(uuid, uuid, int, text) from public, anon, authenticated;
revoke execute on function public.creditos_compra_registrar(uuid, text, text, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.analytics_creditos(date, date) from public, anon;
grant execute on function public.creditos_compra_criar(uuid, uuid, int, text) to service_role;
grant execute on function public.creditos_compra_registrar(uuid, text, text, text, text, timestamptz) to service_role;
grant execute on function public.analytics_creditos(date, date) to authenticated;
