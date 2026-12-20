-- Carteira de créditos de cada organização.
--
-- Os créditos entram em "lotes", cada um com a própria validade:
--   plano  : os créditos do mês da assinatura. O mês conta a partir do início da assinatura (assinou dia 20, renova
--            todo dia 20, mensal ou anual) e o que sobra expira quando o mês termina;
--   bonus  : o bônus do plano na primeira assinatura paga da organização. Não expira;
--   manual : o que o admin lança à mão (presente, compensação), com ou sem validade.
-- O uso (ainda não ligado ao editor) sai primeiro do lote que vence antes.
-- creditos_movimentos é o extrato: cada entrada, saída, expiração e ajuste, só de acréscimo.
--
-- Não há agendador: renovações e expirações atrasadas são lançadas quando o saldo é lido (creditos_processar), com
-- a data em que de fato aconteceram. O resultado é o mesmo que se tivessem rodado na hora.

create table public.creditos_lotes (
  id bigint generated always as identity primary key,
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  origem text not null check (origem in ('plano', 'bonus', 'manual')),
  quantidade int not null check (quantidade > 0),
  restante int not null,
  -- desde quando valem
  inicio timestamptz not null default now(),
  -- vazio = não expira
  expira_em timestamptz,
  assinatura_id uuid,
  -- mês da assinatura (0 = primeiro), só nos lotes do plano
  periodo int,
  constraint creditos_lotes_restante check (restante between 0 and quantidade),
  constraint creditos_lotes_validade check (expira_em is null or expira_em > inicio),
  constraint creditos_lotes_periodo check ((origem = 'plano') = (periodo is not null and assinatura_id is not null))
);
create unique index creditos_lotes_mes_idx on public.creditos_lotes (assinatura_id, periodo) where origem = 'plano';
create index creditos_lotes_org_idx on public.creditos_lotes (organizacao_id) where restante > 0;

create table public.creditos_movimentos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  organizacao_id uuid not null,
  lote_id bigint,
  -- entrada: crédito recebido; uso: gasto no editor; expiracao: venceu ou a assinatura terminou; ajuste: retirada pelo admin
  tipo text not null check (tipo in ('entrada', 'uso', 'expiracao', 'ajuste')),
  origem text check (origem in ('plano', 'bonus', 'manual')),
  -- positiva na entrada, negativa nas saídas
  quantidade int not null check (quantidade <> 0),
  descricao text check (char_length(descricao) <= 200),
  -- quem lançou; vazio quando foi o sistema
  autor_id uuid
);
create index creditos_movimentos_org_idx on public.creditos_movimentos (organizacao_id, criado_em desc);

alter table public.creditos_lotes enable row level security;
alter table public.creditos_movimentos enable row level security;
revoke all on public.creditos_lotes, public.creditos_movimentos from anon, authenticated;
grant select on public.creditos_lotes, public.creditos_movimentos to authenticated;
grant select, insert, update on public.creditos_lotes to service_role;
grant select, insert on public.creditos_movimentos to service_role;

-- Os membros veem a carteira da própria organização; o admin vê todas. Gravar, só pelas funções abaixo.
create policy "creditos_lotes: membros e admin leem" on public.creditos_lotes for select to authenticated
  using ((select public.is_admin()) or public.eh_membro(organizacao_id));
create policy "creditos_movimentos: membros e admin leem" on public.creditos_movimentos for select to authenticated
  using ((select public.is_admin()) or public.eh_membro(organizacao_id));

-- Uso interno: lança renovações e expirações pendentes da organização, cada uma na data certa.
create function public.creditos_processar(p_organizacao uuid)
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
begin
  -- uma de cada vez por organização, para duas leituras ao mesmo tempo não lançarem o mesmo mês duas vezes
  perform pg_advisory_xact_lock(hashtextextended('creditos:' || p_organizacao::text, 0));

  select * into v_ass from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  if found and v_ass.creditos > 0 then
    v_n := 0;
    loop
      v_ini := v_ass.inicio + make_interval(months => v_n);
      exit when v_ini > now() or v_n > 600;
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

-- Uso interno: tira créditos da organização, primeiro dos lotes que vencem antes. Sem saldo suficiente, nada sai.
create function public.creditos_retirar(p_organizacao uuid, p_quantidade int, p_tipo text, p_descricao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_falta int := p_quantidade;
  v_lote public.creditos_lotes;
  v_tira int;
begin
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Quantidade inválida.';
  end if;
  perform public.creditos_processar(p_organizacao);
  if (select coalesce(sum(restante), 0) from public.creditos_lotes
      where organizacao_id = p_organizacao and restante > 0 and inicio <= now() and (expira_em is null or expira_em > now())) < p_quantidade then
    raise exception 'Saldo insuficiente.' using errcode = 'P0002';
  end if;
  for v_lote in
    select * from public.creditos_lotes
    where organizacao_id = p_organizacao and restante > 0 and inicio <= now() and (expira_em is null or expira_em > now())
    order by expira_em nulls last, id
    for update
  loop
    exit when v_falta = 0;
    v_tira := least(v_falta, v_lote.restante);
    update public.creditos_lotes set restante = restante - v_tira where id = v_lote.id;
    insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id)
    values (p_organizacao, v_lote.id, p_tipo, v_lote.origem, -v_tira, p_descricao, (select auth.uid()));
    v_falta := v_falta - v_tira;
  end loop;
end;
$$;

-- Assinatura nova ou mudada: lança os créditos. Na primeira assinatura paga da organização, também o bônus do plano.
-- Ao mudar para um plano com mais créditos, a diferença entra já no mês atual; com menos, vale a partir do próximo.
-- Assinatura encerrada: os créditos do plano que restavam expiram; bônus e lançamentos manuais continuam.
create function public.assinatura_creditos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bonus int;
  v_lote public.creditos_lotes;
  v_id bigint;
begin
  if tg_op = 'INSERT' then
    select bonus_creditos into v_bonus from public.planos where id = new.plano_id;
    if v_bonus > 0 and new.preco > 0 and not exists (
      select 1 from public.creditos_lotes where organizacao_id = new.organizacao_id and origem = 'bonus'
    ) then
      insert into public.creditos_lotes (organizacao_id, origem, quantidade, restante, assinatura_id)
      values (new.organizacao_id, 'bonus', v_bonus, v_bonus, new.id) returning id into v_id;
      insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id)
      values (new.organizacao_id, v_id, 'entrada', 'bonus', v_bonus, 'Bônus da primeira assinatura', (select auth.uid()));
    end if;
    perform public.creditos_processar(new.organizacao_id);
  elsif new.fim is not null and old.fim is null then
    for v_lote in
      select * from public.creditos_lotes where assinatura_id = new.id and origem = 'plano' and restante > 0 for update
    loop
      insert into public.creditos_movimentos (criado_em, organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id)
      values (new.fim, new.organizacao_id, v_lote.id, 'expiracao', 'plano', -v_lote.restante, 'Assinatura encerrada', (select auth.uid()));
      update public.creditos_lotes set restante = 0, expira_em = greatest(new.fim, inicio + interval '1 second') where id = v_lote.id;
    end loop;
  elsif new.fim is null and new.creditos > old.creditos then
    perform public.creditos_processar(new.organizacao_id);
    select * into v_lote from public.creditos_lotes
    where assinatura_id = new.id and origem = 'plano' and inicio <= now() and expira_em > now()
    for update;
    if found then
      update public.creditos_lotes
      set quantidade = quantidade + (new.creditos - old.creditos), restante = restante + (new.creditos - old.creditos)
      where id = v_lote.id;
      insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id)
      values (new.organizacao_id, v_lote.id, 'entrada', 'plano', new.creditos - old.creditos, 'Diferença do plano novo neste mês', (select auth.uid()));
    end if;
  end if;
  return new;
end;
$$;

create trigger assinaturas_creditos
  after insert or update on public.assinaturas
  for each row execute function public.assinatura_creditos();

-- Saldo das organizações do usuário (o admin pode pedir qualquer uma). Lança antes o que estiver pendente.
-- total: o que entrou e ainda vale (para o medidor); restante: o que dá para usar agora.
create function public.creditos_saldo(p_organizacao uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orgs uuid[];
  v_org uuid;
  v_r jsonb := '[]';
begin
  if (select auth.uid()) is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  if p_organizacao is not null then
    if not (public.is_admin() or public.eh_membro(p_organizacao)) then
      raise exception 'Sem acesso a esta organização.' using errcode = '42501';
    end if;
    v_orgs := array[p_organizacao];
  else
    select coalesce(array_agg(m.organizacao_id), '{}') into v_orgs
    from public.organizacao_membros m where m.usuario_id = (select auth.uid());
  end if;
  foreach v_org in array v_orgs loop
    perform public.creditos_processar(v_org);
  end loop;
  select coalesce(jsonb_agg(x order by x.tipo, x.nome), '[]') into v_r
  from (
    select o.id, o.tipo, o.nome,
      coalesce(sum(l.restante), 0)::int as restante,
      coalesce(sum(l.quantidade), 0)::int as total,
      coalesce(sum(l.restante) filter (where l.origem = 'plano'), 0)::int as plano,
      coalesce(sum(l.restante) filter (where l.origem = 'bonus'), 0)::int as bonus,
      coalesce(sum(l.restante) filter (where l.origem = 'manual'), 0)::int as manual,
      (select a.creditos from public.assinaturas a where a.organizacao_id = o.id and a.fim is null) as creditos_mes,
      (select min(l2.expira_em) from public.creditos_lotes l2
        where l2.organizacao_id = o.id and l2.origem = 'plano' and l2.expira_em > now()
          and exists (select 1 from public.assinaturas a where a.id = l2.assinatura_id and a.fim is null)) as renova_em,
      (select min(l3.expira_em) from public.creditos_lotes l3
        where l3.organizacao_id = o.id and l3.origem = 'manual' and l3.restante > 0 and l3.expira_em > now()) as manual_expira_em
    from public.organizacoes o
    left join public.creditos_lotes l on l.organizacao_id = o.id and l.inicio <= now() and (l.expira_em is null or l.expira_em > now())
      and (l.restante > 0 or l.origem = 'plano')
    where o.id = any (v_orgs)
    group by o.id
  ) x;
  return v_r;
end;
$$;

-- Admin: dá créditos (com ou sem validade) ou tira (ajuste), sempre com o motivo.
create function public.admin_creditos_lancar(p_organizacao uuid, p_quantidade int, p_expira date, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := nullif(btrim(p_motivo), '');
  v_expira timestamptz;
  v_id bigint;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizacoes where id = p_organizacao) then
    raise exception 'Organização não encontrada.';
  end if;
  if v_motivo is null or char_length(v_motivo) > 200 then
    raise exception 'Escreva o motivo (até 200 caracteres).';
  end if;
  if p_quantidade is null or p_quantidade = 0 or abs(p_quantidade) > 100000000 then
    raise exception 'Informe uma quantidade diferente de zero.';
  end if;
  if p_quantidade < 0 then
    if p_expira is not null then
      raise exception 'Retirada não tem validade.';
    end if;
    perform public.creditos_retirar(p_organizacao, -p_quantidade, 'ajuste', v_motivo);
    return;
  end if;
  -- vale até o fim do dia escolhido, no horário de Brasília
  v_expira := (p_expira + 1)::timestamp at time zone 'America/Sao_Paulo';
  if v_expira <= now() then
    raise exception 'A validade precisa ser uma data futura.';
  end if;
  insert into public.creditos_lotes (organizacao_id, origem, quantidade, restante, expira_em)
  values (p_organizacao, 'manual', p_quantidade, p_quantidade, v_expira) returning id into v_id;
  insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id)
  values (p_organizacao, v_id, 'entrada', 'manual', p_quantidade, v_motivo, (select auth.uid()));
end;
$$;

revoke execute on function public.creditos_processar(uuid) from public, anon, authenticated;
revoke execute on function public.creditos_retirar(uuid, int, text, text) from public, anon, authenticated;
revoke execute on function public.assinatura_creditos() from public, anon, authenticated;
revoke execute on function public.creditos_saldo(uuid) from public, anon;
revoke execute on function public.admin_creditos_lancar(uuid, int, date, text) from public, anon;
grant execute on function public.creditos_saldo(uuid) to authenticated;
grant execute on function public.admin_creditos_lancar(uuid, int, date, text) to authenticated;
grant execute on function public.creditos_processar(uuid) to service_role;
grant execute on function public.creditos_retirar(uuid, int, text, text) to service_role;
