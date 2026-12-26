-- Pagamento online das assinaturas (decidido em 26/12/2026): Asaas para clientes do Brasil (em reais; Pix, boleto ou
-- cartão, escolhidos na fatura) e Stripe para clientes de fora (em dólar, cartão). Os dois ficam atrás da mesma
-- estrutura: o resto da plataforma (assinaturas, créditos, Analytics) não sabe qual gateway cobrou.
--
-- Fluxo:
--   1. O gestor escolhe o plano. A Edge Function "pagamento" chama checkout_criar, que valida e guarda uma cópia do
--      que foi contratado (checkouts), e abre a cobrança no gateway.
--   2. Os avisos do gateway (Edge Functions asaas-webhook e stripe-webhook) chamam pagamento_registrar.
--      O primeiro pagamento confirmado cria a assinatura; os seguintes estendem pago_ate.
--   3. Os créditos do mês só entram para os meses já pagos (creditos_processar olha pago_ate). Sem pagamento, eles
--      param de renovar, sem precisar de agendador.
--   4. Cancelada (pelo cliente ou pelo gateway), a assinatura vale até o fim do período pago (cancelar_em) e então é
--      encerrada na próxima leitura do saldo.
-- Assinaturas atribuídas pelo admin continuam como antes (gateway vazio, sem pago_ate).

-- 1) Preços em dólar nos planos (vazio = o plano não é vendido fora do Brasil)
alter table public.planos
  add column preco_mensal_usd int check (preco_mensal_usd between 0 and 100000000),
  add column preco_anual_usd int check (preco_anual_usd between 0 and 1000000000),
  add column preco_vaga_extra_usd int check (preco_vaga_extra_usd between 0 and 100000000);

-- 2) Assinaturas pagas online
alter table public.assinaturas
  -- vazio = atribuída pelo admin
  add column gateway text check (gateway in ('asaas', 'stripe')),
  -- código da assinatura no gateway
  add column gateway_id text check (char_length(gateway_id) <= 100),
  -- moeda cobrada. "preco" continua em centavos de real (para o Analytics); no dólar, convertido pela cotação do dia
  add column moeda text not null default 'BRL' check (moeda in ('BRL', 'USD')),
  -- valor por ciclo na moeda cobrada, em centavos
  add column valor_moeda int check (valor_moeda >= 0),
  -- até quando está pago; vazio = sem controle de pagamento (atribuída pelo admin)
  add column pago_ate timestamptz,
  -- cancelada: é encerrada nesta data (o fim do período pago)
  add column cancelar_em timestamptz,
  add column cancelar_motivo text check (char_length(cancelar_motivo) <= 200),
  add constraint assinaturas_gateway_id check ((gateway is null) = (gateway_id is null));
create unique index assinaturas_gateway_idx on public.assinaturas (gateway, gateway_id) where gateway is not null;

-- 3) Cliente de cada organização em cada gateway
create table public.pagamento_clientes (
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  gateway text not null check (gateway in ('asaas', 'stripe')),
  cliente_id text not null check (char_length(cliente_id) <= 100),
  -- CPF ou CNPJ, só os dígitos (Asaas)
  documento text check (documento ~ '^[0-9]{11}([0-9]{3})?$'),
  criado_em timestamptz not null default now(),
  primary key (organizacao_id, gateway)
);

-- 4) Pedidos de assinatura: a cópia do que foi escolhido, até o pagamento confirmar
create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  usuario_id uuid references public.profiles (id) on delete set null,
  gateway text not null check (gateway in ('asaas', 'stripe')),
  plano_id uuid not null references public.planos (id),
  plano_nome text not null,
  ciclo text not null check (ciclo in ('mensal', 'anual')),
  usuarios int not null check (usuarios between 1 and 10000),
  creditos int not null check (creditos >= 0),
  moeda text not null check (moeda in ('BRL', 'USD')),
  -- por ciclo, na moeda, em centavos
  valor int not null check (valor > 0),
  -- o mesmo em centavos de real
  preco_brl int not null check (preco_brl > 0),
  -- Stripe: a sessão de checkout. Asaas: vazio
  gateway_id text check (char_length(gateway_id) <= 200),
  -- a assinatura no gateway (Asaas: criada junto; Stripe: quando o checkout termina)
  gateway_assinatura text check (char_length(gateway_assinatura) <= 100),
  -- para onde mandar o cliente pagar
  url text check (char_length(url) <= 1000),
  situacao text not null default 'aberto' check (situacao in ('aberto', 'pago', 'expirado', 'cancelado')),
  concluido_em timestamptz,
  assinatura_id uuid
);
create index checkouts_org_idx on public.checkouts (organizacao_id, criado_em desc);
create index checkouts_gateway_idx on public.checkouts (gateway, gateway_assinatura) where gateway_assinatura is not null;

-- 5) Cobranças (faturas) de cada gateway
create table public.pagamentos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  assinatura_id uuid,
  checkout_id uuid,
  gateway text not null check (gateway in ('asaas', 'stripe')),
  gateway_id text not null check (char_length(gateway_id) <= 100),
  moeda text not null check (moeda in ('BRL', 'USD')),
  valor int not null check (valor >= 0),
  situacao text not null check (situacao in ('pendente', 'pago', 'atrasado', 'estornado', 'cancelado')),
  -- pix, boleto ou cartao
  meio text check (meio in ('pix', 'boleto', 'cartao')),
  vencimento date,
  pago_em timestamptz,
  -- até quando este pagamento mantém a assinatura
  cobre_ate timestamptz,
  fatura_url text check (char_length(fatura_url) <= 1000),
  unique (gateway, gateway_id)
);
create index pagamentos_org_idx on public.pagamentos (organizacao_id, criado_em desc);

-- 6) Avisos recebidos dos gateways: evita processar o mesmo duas vezes e guarda o que chegou, para conferência
create table public.gateway_eventos (
  id bigint generated always as identity primary key,
  recebido_em timestamptz not null default now(),
  gateway text not null check (gateway in ('asaas', 'stripe')),
  evento_id text not null check (char_length(evento_id) <= 200),
  tipo text not null check (char_length(tipo) <= 100),
  -- processado, ignorado ou erro
  resultado text check (resultado in ('processado', 'ignorado', 'erro')),
  erro text check (char_length(erro) <= 1000),
  dados jsonb not null,
  unique (gateway, evento_id)
);
create index gateway_eventos_recebido_idx on public.gateway_eventos (recebido_em desc);

alter table public.pagamento_clientes enable row level security;
alter table public.checkouts enable row level security;
alter table public.pagamentos enable row level security;
alter table public.gateway_eventos enable row level security;
revoke all on public.pagamento_clientes, public.checkouts, public.pagamentos, public.gateway_eventos from anon, authenticated;
grant select on public.pagamento_clientes, public.checkouts, public.pagamentos, public.gateway_eventos to authenticated;
grant select, insert, update on public.pagamento_clientes, public.checkouts, public.pagamentos, public.gateway_eventos to service_role;

create policy "pagamento_clientes: só admin lê" on public.pagamento_clientes for select to authenticated
  using ((select public.is_admin()));
create policy "checkouts: membros e admin leem" on public.checkouts for select to authenticated
  using ((select public.is_admin()) or public.eh_membro(organizacao_id));
create policy "pagamentos: membros e admin leem" on public.pagamentos for select to authenticated
  using ((select public.is_admin()) or public.eh_membro(organizacao_id));
create policy "gateway_eventos: só admin lê" on public.gateway_eventos for select to authenticated
  using ((select public.is_admin()));

-- 7) Planos à venda, agora com os preços em dólar (o tipo de retorno mudou: a função é recriada)
drop function public.planos_a_venda();
create function public.planos_a_venda()
returns table (
  id uuid, nome text, descricao text, tipo public.organizacao_tipo,
  preco_mensal int, preco_anual int, creditos int, bonus_creditos int, vagas int, preco_vaga_extra int,
  preco_mensal_usd int, preco_anual_usd int, preco_vaga_extra_usd int
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nome, p.descricao, p.tipo, p.preco_mensal, p.preco_anual, p.creditos, p.bonus_creditos, p.vagas,
         p.preco_vaga_extra, p.preco_mensal_usd, p.preco_anual_usd, p.preco_vaga_extra_usd
  from public.planos p
  where p.a_venda
  order by p.tipo, p.preco_mensal, p.nome;
$$;
revoke execute on function public.planos_a_venda() from public, anon;
grant execute on function public.planos_a_venda() to authenticated;

-- 8) A tela Assinatura também mostra como a assinatura é paga e o pedido em aberto, se houver
create or replace function public.minhas_assinaturas()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id,
    'nome', o.nome,
    'tipo', o.tipo,
    'papel', m.papel,
    'usuarios', (select count(*) from public.organizacao_membros x where x.organizacao_id = o.id),
    'tem_bonus', not exists (select 1 from public.creditos_lotes l where l.organizacao_id = o.id and l.origem = 'bonus'),
    'assinatura', (
      select jsonb_build_object('plano_id', a.plano_id, 'plano', p.nome, 'ciclo', a.ciclo, 'preco', a.preco,
                                'creditos', a.creditos, 'usuarios', a.usuarios, 'inicio', a.inicio,
                                'gateway', a.gateway, 'moeda', a.moeda, 'valor_moeda', a.valor_moeda,
                                'pago_ate', a.pago_ate, 'cancelar_em', a.cancelar_em)
      from public.assinaturas a join public.planos p on p.id = a.plano_id
      where a.organizacao_id = o.id and a.fim is null
    ),
    'pedido', (
      select jsonb_build_object('id', c.id, 'plano', c.plano_nome, 'ciclo', c.ciclo, 'moeda', c.moeda,
                                'valor', c.valor, 'url', c.url, 'criado_em', c.criado_em)
      from public.checkouts c
      where c.organizacao_id = o.id and c.situacao = 'aberto' and c.url is not null
        and c.criado_em > now() - interval '3 days'
      order by c.criado_em desc limit 1
    )
  ) order by o.tipo desc, o.nome), '[]'::jsonb)
  from public.organizacao_membros m
  join public.organizacoes o on o.id = m.organizacao_id
  where m.usuario_id = (select auth.uid());
$$;

-- 9) Créditos do mês só para os meses pagos; cancelada, encerra no fim do período pago
create or replace function public.creditos_processar(p_organizacao uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ass public.assinaturas;
  v_lote public.creditos_lotes;
  v_n int;
  v_ini timestamptz;
  v_id bigint;
  v_tem boolean;
begin
  -- uma de cada vez por organização, para duas leituras ao mesmo tempo não lançarem o mesmo mês duas vezes
  perform pg_advisory_xact_lock(hashtextextended('creditos:' || p_organizacao::text, 0));

  select * into v_ass from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  v_tem := found;
  if v_tem and v_ass.creditos > 0 then
    v_n := 0;
    loop
      v_ini := v_ass.inicio + make_interval(months => v_n);
      exit when v_ini > now() or v_n > 600;
      -- paga online: só os meses que começam antes do fim do período pago (ou do cancelamento)
      exit when v_ass.pago_ate is not null and v_ini >= v_ass.pago_ate;
      exit when v_ass.cancelar_em is not null and v_ini >= v_ass.cancelar_em;
      if not exists (select 1 from public.creditos_lotes where assinatura_id = v_ass.id and periodo = v_n and origem = 'plano') then
        insert into public.creditos_lotes (organizacao_id, origem, quantidade, restante, inicio, expira_em, assinatura_id, periodo)
        values (p_organizacao, 'plano', v_ass.creditos, v_ass.creditos, v_ini, v_ass.inicio + make_interval(months => v_n + 1), v_ass.id, v_n)
        returning id into v_id;
        insert into public.creditos_movimentos (criado_em, organizacao_id, lote_id, tipo, origem, quantidade, descricao)
        values (v_ini, p_organizacao, v_id, 'entrada', 'plano', v_ass.creditos,
          case when v_n = 0 then 'Créditos do plano (primeiro mês)' else 'Renovação mensal do plano' end);
      end if;
      v_n := v_n + 1;
    end loop;
  end if;

  -- cancelada e já no fim do período pago: encerra, com a data em que de fato terminou
  if v_tem and v_ass.cancelar_em is not null and v_ass.cancelar_em <= now() then
    perform set_config('app.motivo', coalesce(v_ass.cancelar_motivo, 'Assinatura cancelada'), true);
    update public.assinaturas set fim = greatest(v_ass.cancelar_em, v_ass.inicio) where id = v_ass.id;
    perform set_config('app.motivo', '', true);
  end if;

  for v_lote in
    select * from public.creditos_lotes
    where organizacao_id = p_organizacao and restante > 0 and expira_em <= now()
    for update
  loop
    insert into public.creditos_movimentos (criado_em, organizacao_id, lote_id, tipo, origem, quantidade, descricao)
    values (v_lote.expira_em, p_organizacao, v_lote.id, 'expiracao', v_lote.origem, -v_lote.restante,
      case when v_lote.origem = 'plano' then 'Créditos do mês que não foram usados' else 'Créditos vencidos' end);
    update public.creditos_lotes set restante = 0 where id = v_lote.id;
  end loop;
end;
$$;

-- 10) Pedido de assinatura (chamada pela Edge Function "pagamento", com o usuário já autenticado por ela)
-- Valida, calcula o valor e guarda a cópia do que foi escolhido. Pedidos anteriores em aberto da organização são
-- cancelados e devolvidos, para a função fechá-los também no gateway.
create function public.checkout_criar(p_usuario uuid, p_organizacao uuid, p_plano uuid, p_ciclo text, p_moeda text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes;
  v_plano public.planos;
  v_atual public.assinaturas;
  v_membros int;
  v_usuarios int;
  v_mensal int;
  v_anual int;
  v_extra int;
  v_valor int;
  v_preco_brl int;
  v_anteriores jsonb;
  v_id uuid;
begin
  if p_moeda is null or p_moeda not in ('BRL', 'USD') then
    raise exception 'Moeda inválida.';
  end if;
  select * into v_org from public.organizacoes where id = p_organizacao for update;
  if not found then
    raise exception 'Organização não encontrada.';
  end if;
  if not exists (
    select 1 from public.organizacao_membros m join public.profiles p on p.id = m.usuario_id
    where m.organizacao_id = p_organizacao and m.usuario_id = p_usuario and m.papel = 'gestor' and p.ativo
  ) then
    raise exception 'Só o gestor pode contratar o plano.' using errcode = '42501';
  end if;
  select * into v_plano from public.planos where id = p_plano and a_venda;
  if not found then
    raise exception 'Este plano não está à venda.';
  end if;
  if v_plano.tipo <> v_org.tipo then
    raise exception 'Este plano não é para esse tipo de conta.';
  end if;
  if p_ciclo is null or p_ciclo not in ('mensal', 'anual') then
    raise exception 'Escolha mensal ou anual.';
  end if;

  select * into v_atual from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  if found and v_atual.gateway is not null then
    raise exception 'A assinatura já é paga online. Para mudar de plano, fale com a gente.';
  end if;

  if p_moeda = 'BRL' then
    v_mensal := v_plano.preco_mensal; v_anual := v_plano.preco_anual; v_extra := v_plano.preco_vaga_extra;
  else
    v_mensal := v_plano.preco_mensal_usd; v_anual := v_plano.preco_anual_usd; v_extra := v_plano.preco_vaga_extra_usd;
    if v_mensal is null then
      raise exception 'Este plano ainda não está à venda fora do Brasil.';
    end if;
  end if;
  if p_ciclo = 'anual' and v_anual is null then
    raise exception 'Este plano não tem opção anual.';
  end if;

  select count(*) into v_membros from public.organizacao_membros where organizacao_id = p_organizacao;
  v_usuarios := case when v_org.tipo = 'individual' then 1 else greatest(v_membros, v_plano.vagas) end;
  if v_usuarios > v_plano.vagas and v_extra is null then
    raise exception 'Este plano comporta % usuários e a sua equipe tem %.', v_plano.vagas, v_membros;
  end if;
  -- igual a precoTabela (src/lib/planos.ts)
  v_valor := case when p_ciclo = 'anual'
    then v_anual + (v_usuarios - v_plano.vagas) * coalesce(v_extra, 0) * 12
    else v_mensal + (v_usuarios - v_plano.vagas) * coalesce(v_extra, 0) end;
  if v_valor <= 0 then
    raise exception 'Plano sem valor não passa pelo pagamento. Fale com a gente.';
  end if;
  v_preco_brl := case when p_moeda = 'BRL' then v_valor
    else round(v_valor * (select dolar from public.cobranca_config))::int end;

  with fechados as (
    update public.checkouts set situacao = 'cancelado', concluido_em = now()
    where organizacao_id = p_organizacao and situacao = 'aberto'
    returning gateway, gateway_id, gateway_assinatura
  )
  select coalesce(jsonb_agg(jsonb_build_object('gateway', gateway, 'gateway_id', gateway_id,
                                               'gateway_assinatura', gateway_assinatura)), '[]')
  into v_anteriores from fechados;

  insert into public.checkouts (organizacao_id, usuario_id, gateway, plano_id, plano_nome, ciclo, usuarios, creditos,
                                moeda, valor, preco_brl)
  values (p_organizacao, p_usuario, case when p_moeda = 'BRL' then 'asaas' else 'stripe' end, v_plano.id, v_plano.nome,
          p_ciclo, v_usuarios, v_plano.creditos, p_moeda, v_valor, v_preco_brl)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'gateway', case when p_moeda = 'BRL' then 'asaas' else 'stripe' end,
    'plano', v_plano.nome, 'ciclo', p_ciclo, 'moeda', p_moeda, 'valor', v_valor, 'usuarios', v_usuarios,
    'creditos', v_plano.creditos, 'organizacao_nome', v_org.nome, 'organizacao_tipo', v_org.tipo,
    'anteriores', v_anteriores);
end;
$$;

-- 11) Uma cobrança mudou no gateway. Pago: no primeiro pagamento cria a assinatura com a cópia do pedido; nos
-- seguintes, estende pago_ate e lança os créditos que estavam esperando o pagamento.
-- p_cobre_ate vazio = vencimento + 1 ciclo (Asaas). Devolve o que a Edge Function precisa para os próximos passos.
create function public.pagamento_registrar(
  p_gateway text, p_pagamento text, p_assinatura_gw text, p_checkout uuid, p_situacao text, p_moeda text, p_valor int,
  p_meio text, p_vencimento date, p_pago_em timestamptz, p_cobre_ate timestamptz, p_fatura text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chk public.checkouts;
  v_ass public.assinaturas;
  v_org uuid;
  v_ciclo text;
  v_cobre timestamptz;
  v_pag bigint;
  v_nova boolean := false;
  v_vencida boolean := false;
begin
  if p_situacao not in ('pendente', 'pago', 'atrasado', 'estornado', 'cancelado') then
    raise exception 'Situação inválida: %', p_situacao;
  end if;

  if p_checkout is not null then
    select * into v_chk from public.checkouts where id = p_checkout and gateway = p_gateway for update;
  end if;
  if v_chk.id is null and p_assinatura_gw is not null then
    select * into v_chk from public.checkouts
    where gateway = p_gateway and gateway_assinatura = p_assinatura_gw order by criado_em desc limit 1 for update;
  end if;
  if p_assinatura_gw is not null then
    select * into v_ass from public.assinaturas where gateway = p_gateway and gateway_id = p_assinatura_gw for update;
  end if;
  if v_ass.id is null and v_chk.assinatura_id is not null then
    select * into v_ass from public.assinaturas where id = v_chk.assinatura_id for update;
  end if;
  v_org := coalesce(v_ass.organizacao_id, v_chk.organizacao_id);
  if v_org is null then
    -- cobrança que não é de uma assinatura da plataforma
    return jsonb_build_object('ignorado', true);
  end if;
  v_ciclo := coalesce(v_ass.ciclo, v_chk.ciclo);
  v_cobre := coalesce(p_cobre_ate,
    case when p_vencimento is not null then
      (p_vencimento + case when v_ciclo = 'anual' then interval '1 year' else interval '1 month' end)::timestamp
        at time zone 'America/Sao_Paulo' end);

  -- primeiro pagamento confirmado: nasce a assinatura (a atribuída pelo admin, se houver, termina)
  if p_situacao = 'pago' and v_ass.id is null then
    perform public.assinatura_encerrar(v_org, 'Passou para o pagamento online');
    insert into public.assinaturas (organizacao_id, plano_id, ciclo, preco, creditos, usuarios, gateway, gateway_id,
                                    moeda, valor_moeda, pago_ate)
    values (v_org, v_chk.plano_id, v_chk.ciclo, v_chk.preco_brl, v_chk.creditos, v_chk.usuarios, p_gateway,
            coalesce(p_assinatura_gw, v_chk.gateway_assinatura), v_chk.moeda, v_chk.valor, v_cobre)
    returning * into v_ass;
    v_nova := true;
    update public.organizacoes set vagas = v_chk.usuarios
    where id = v_org and tipo = 'corporativo' and vagas <> v_chk.usuarios;
    update public.checkouts set situacao = 'pago', concluido_em = now(), assinatura_id = v_ass.id,
      gateway_assinatura = coalesce(gateway_assinatura, p_assinatura_gw)
    where id = v_chk.id;
  elsif p_situacao = 'pago' and v_ass.fim is null and v_cobre is not null then
    update public.assinaturas set pago_ate = greatest(coalesce(pago_ate, v_cobre), v_cobre) where id = v_ass.id;
    perform public.creditos_processar(v_org);
  end if;

  -- a primeira fatura venceu sem pagamento: o pedido expira e a Edge Function cancela a assinatura no gateway
  if p_situacao in ('atrasado', 'cancelado') and v_ass.id is null and v_chk.situacao = 'aberto' then
    update public.checkouts set situacao = 'expirado', concluido_em = now() where id = v_chk.id;
    v_vencida := p_situacao = 'atrasado';
  end if;

  insert into public.pagamentos (organizacao_id, assinatura_id, checkout_id, gateway, gateway_id, moeda, valor,
                                 situacao, meio, vencimento, pago_em, cobre_ate, fatura_url)
  values (v_org, v_ass.id, v_chk.id, p_gateway, p_pagamento, coalesce(p_moeda, v_chk.moeda, v_ass.moeda),
          coalesce(p_valor, 0), p_situacao, p_meio, p_vencimento, p_pago_em,
          case when p_situacao = 'pago' then v_cobre end, p_fatura)
  on conflict (gateway, gateway_id) do update set
    atualizado_em = now(),
    assinatura_id = coalesce(excluded.assinatura_id, pagamentos.assinatura_id),
    checkout_id = coalesce(pagamentos.checkout_id, excluded.checkout_id),
    valor = case when excluded.valor > 0 then excluded.valor else pagamentos.valor end,
    -- avisos fora de ordem não desfazem um pagamento confirmado; estorno é definitivo
    situacao = case
      when pagamentos.situacao = 'estornado' then 'estornado'
      when pagamentos.situacao = 'pago' and excluded.situacao in ('pendente', 'atrasado', 'cancelado') then 'pago'
      else excluded.situacao end,
    meio = coalesce(excluded.meio, pagamentos.meio),
    vencimento = coalesce(excluded.vencimento, pagamentos.vencimento),
    pago_em = coalesce(pagamentos.pago_em, excluded.pago_em),
    cobre_ate = coalesce(excluded.cobre_ate, pagamentos.cobre_ate),
    fatura_url = coalesce(excluded.fatura_url, pagamentos.fatura_url)
  returning id into v_pag;

  return jsonb_build_object('pagamento', v_pag, 'organizacao', v_org, 'assinatura', v_ass.id, 'nova', v_nova,
    'primeira_vencida', v_vencida, 'checkout', v_chk.id,
    'gateway_assinatura', coalesce(p_assinatura_gw, v_chk.gateway_assinatura));
end;
$$;

-- 12) A assinatura foi cancelada no gateway (pelo cliente, pelo admin no painel do gateway ou por falta de pagamento).
-- Continua valendo até o fim do período pago; p_imediato encerra já (estorno, fraude).
create function public.pagamento_cancelamento(p_gateway text, p_assinatura_gw text, p_motivo text, p_imediato boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ass public.assinaturas;
  v_quando timestamptz;
begin
  select * into v_ass from public.assinaturas
  where gateway = p_gateway and gateway_id = p_assinatura_gw and fim is null for update;
  if not found then
    -- ainda não tinha pago: só fecha o pedido
    update public.checkouts set situacao = 'cancelado', concluido_em = now()
    where gateway = p_gateway and gateway_assinatura = p_assinatura_gw and situacao = 'aberto';
    return jsonb_build_object('assinatura', null);
  end if;
  v_quando := case when p_imediato then now() else greatest(now(), coalesce(v_ass.pago_ate, now())) end;
  update public.assinaturas
  set cancelar_em = least(coalesce(cancelar_em, v_quando), v_quando),
      cancelar_motivo = coalesce(cancelar_motivo, left(btrim(p_motivo), 200))
  where id = v_ass.id;
  -- se já é hora, encerra agora
  perform public.creditos_processar(v_ass.organizacao_id);
  return jsonb_build_object('assinatura', v_ass.id, 'organizacao', v_ass.organizacao_id,
    'encerra_em', least(coalesce(v_ass.cancelar_em, v_quando), v_quando));
end;
$$;

-- 13) O admin não muda nem cancela por aqui uma assinatura paga online: o gateway continuaria cobrando.
create or replace function public.admin_assinatura_salvar(p_organizacao uuid, p_plano uuid, p_ciclo text, p_usuarios int, p_preco int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes;
  v_plano public.planos;
  v_atual public.assinaturas;
  v_usuarios int;
  v_total int;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  select * into v_org from public.organizacoes where id = p_organizacao for update;
  if not found then
    raise exception 'Organização não encontrada.';
  end if;
  select * into v_plano from public.planos where id = p_plano;
  if not found then
    raise exception 'Plano não encontrado.';
  end if;
  if v_plano.tipo <> v_org.tipo then
    raise exception 'Este plano não é para esse tipo de organização.';
  end if;
  if p_ciclo is null or p_ciclo not in ('mensal', 'anual') then
    raise exception 'Escolha mensal ou anual.';
  end if;
  if p_preco is null or p_preco < 0 then
    raise exception 'Informe o valor cobrado.';
  end if;
  v_usuarios := case when v_org.tipo = 'individual' then 1 else p_usuarios end;
  if v_usuarios is null or v_usuarios < 1 then
    raise exception 'Informe o número de usuários.';
  end if;
  select count(*) into v_total from public.organizacao_membros where organizacao_id = p_organizacao;
  if v_usuarios < v_total then
    raise exception 'A empresa já tem % usuários: a assinatura não pode ter menos que isso.', v_total;
  end if;

  select * into v_atual from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  if found and v_atual.gateway is not null then
    raise exception 'Esta assinatura é paga online (%). Mudanças passam pelo pagamento, não por aqui.',
      case v_atual.gateway when 'asaas' then 'Asaas' else 'Stripe' end;
  end if;
  if not found then
    insert into public.assinaturas (organizacao_id, plano_id, ciclo, preco, creditos, usuarios)
    values (p_organizacao, p_plano, p_ciclo, p_preco, v_plano.creditos, v_usuarios);
  elsif (v_atual.plano_id, v_atual.ciclo, v_atual.preco, v_atual.usuarios) = (p_plano, p_ciclo, p_preco, v_usuarios) then
    raise exception 'Nada mudou na assinatura.';
  else
    update public.assinaturas
    set plano_id = p_plano, ciclo = p_ciclo, preco = p_preco, usuarios = v_usuarios,
      -- no mesmo plano, continuam os créditos contratados
      creditos = case when v_atual.plano_id = p_plano then v_atual.creditos else v_plano.creditos end
    where id = v_atual.id;
  end if;
  update public.organizacoes set vagas = v_usuarios where id = p_organizacao and vagas <> v_usuarios;
end;
$$;

create or replace function public.admin_assinatura_cancelar(p_organizacao uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gateway text;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  select gateway into v_gateway from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  if v_gateway is not null then
    raise exception 'Esta assinatura é paga online (%). Cancele no painel do gateway: o cancelamento chega aqui sozinho.',
      case v_gateway when 'asaas' then 'Asaas' else 'Stripe' end;
  end if;
  if not public.assinatura_encerrar(p_organizacao, p_motivo) then
    raise exception 'Esta organização não tem assinatura ativa.';
  end if;
end;
$$;

revoke execute on function public.checkout_criar(uuid, uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.pagamento_registrar(text, text, text, uuid, text, text, int, text, date, timestamptz, timestamptz, text) from public, anon, authenticated;
revoke execute on function public.pagamento_cancelamento(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.checkout_criar(uuid, uuid, uuid, text, text) to service_role;
grant execute on function public.pagamento_registrar(text, text, text, uuid, text, text, int, text, date, timestamptz, timestamptz, text) to service_role;
grant execute on function public.pagamento_cancelamento(text, text, text, boolean) to service_role;
