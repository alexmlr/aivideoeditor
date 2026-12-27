-- Troca de plano em assinatura paga online (decidido em 26/12/2026):
--   * upgrade: paga agora, com desconto dos dias não usados, e começa na hora;
--   * plano menor, anual para mensal e reativação: valem no fim do período pago, sem cobrança agora;
--   * créditos do plano anterior: ver a migration 20261226000006.
-- Toda troca é uma assinatura nova no gateway; a anterior é cancelada lá pelas Edge Functions.

alter table public.checkouts
  -- desconto da primeira cobrança (dias não usados do plano anterior), em centavos da moeda
  add column desconto int not null default 0 check (desconto >= 0),
  -- vazio = começa quando o pagamento confirmar
  add column inicia_em timestamptz,
  -- a assinatura que este pedido troca
  add column substitui uuid,
  -- troca agendada já paga: até quando o pagamento cobre
  add column cobre_agendado timestamptz;
alter table public.checkouts drop constraint checkouts_situacao_check;
alter table public.checkouts add constraint checkouts_situacao_check
  check (situacao in ('aberto', 'agendado', 'pago', 'expirado', 'cancelado'));

create or replace function public.assinatura_creditos()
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
  -- numa troca de plano, os créditos do plano anterior continuam até a data em que venceriam
  elsif new.fim is not null and old.fim is null and coalesce(current_setting('app.motivo', true), '') <> 'Troca de plano' then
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

-- O pedido passa a valer: encerra a assinatura em vigor e cria a nova. Devolve o que precisa ser cancelado no gateway.
create function public.assinatura_ativar(p_checkout uuid, p_cobre timestamptz, p_assinatura_gw text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chk public.checkouts;
  v_substituidas jsonb;
  v_id uuid;
begin
  select * into v_chk from public.checkouts where id = p_checkout and situacao <> 'pago' for update;
  if not found then
    return '[]';
  end if;
  update public.checkouts set situacao = 'pago', concluido_em = now() where id = v_chk.id;

  with outras as (
    update public.checkouts set situacao = 'cancelado', concluido_em = now()
    where organizacao_id = v_chk.organizacao_id and situacao = 'agendado'
    returning gateway, gateway_assinatura
  )
  select coalesce(jsonb_agg(x), '[]') into v_substituidas from (
    select gateway, gateway_assinatura from outras where gateway_assinatura is not null
    union all
    select gateway, gateway_id from public.assinaturas
    where organizacao_id = v_chk.organizacao_id and fim is null and gateway is not null and cancelar_em is null
  ) x;

  perform set_config('app.motivo', 'Troca de plano', true);
  update public.assinaturas set fim = now() where organizacao_id = v_chk.organizacao_id and fim is null;
  perform set_config('app.motivo', '', true);

  insert into public.assinaturas (organizacao_id, plano_id, ciclo, preco, creditos, usuarios, gateway, gateway_id,
                                  moeda, valor_moeda, pago_ate)
  values (v_chk.organizacao_id, v_chk.plano_id, v_chk.ciclo, v_chk.preco_brl, v_chk.creditos, v_chk.usuarios, v_chk.gateway,
          coalesce(p_assinatura_gw, v_chk.gateway_assinatura), v_chk.moeda, v_chk.valor, p_cobre)
  returning id into v_id;
  update public.checkouts set assinatura_id = v_id, gateway_assinatura = coalesce(gateway_assinatura, p_assinatura_gw)
  where id = v_chk.id;
  update public.organizacoes set vagas = v_chk.usuarios
  where id = v_chk.organizacao_id and tipo = 'corporativo' and vagas <> v_chk.usuarios;
  return v_substituidas;
end;
$$;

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

  -- troca agendada, já paga e na data: passa a valer agora
  perform public.assinatura_ativar(c.id, c.cobre_agendado) from public.checkouts c
  where c.organizacao_id = p_organizacao and c.situacao = 'agendado' and c.cobre_agendado is not null and c.inicia_em <= now();

  select * into v_ass from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  v_tem := found;
  if v_tem and v_ass.creditos > 0 then
    v_n := 0;
    loop
      v_ini := v_ass.inicio + make_interval(months => v_n);
      exit when v_ini > now() or v_n > 600;
      -- paga online: só os meses que começam antes do fim do período pago (ou do cancelamento)
      exit when v_n > 0 and v_ass.pago_ate is not null and v_ini + interval '5 days' >= v_ass.pago_ate;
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

create or replace function public.checkout_criar(p_usuario uuid, p_organizacao uuid, p_plano uuid, p_ciclo text, p_moeda text)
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
  v_desconto int := 0;
  v_inicia timestamptz;
  v_substitui uuid;
  v_periodo interval;
  v_minimo int;
  v_upgrade boolean;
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

  perform public.creditos_processar(p_organizacao);
  if exists (select 1 from public.checkouts where organizacao_id = p_organizacao and situacao = 'agendado' and cobre_agendado is not null) then
    raise exception 'Já existe uma troca de plano paga aguardando a data. Fale com a gente para mudar.';
  end if;
  select * into v_atual from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  if found and v_atual.gateway is not null then
    if v_atual.moeda <> p_moeda then
      raise exception 'A sua assinatura é cobrada em %. A troca de plano continua na mesma moeda.',
        case v_atual.moeda when 'BRL' then 'reais' else 'dólar' end;
    end if;
    if v_atual.plano_id = p_plano and v_atual.ciclo = p_ciclo and v_atual.cancelar_em is null then
      raise exception 'Este já é o seu plano.';
    end if;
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
  -- Assinatura online em vigor: upgrade (mais créditos, ou o mesmo plano passando a anual) começa agora, com
  -- desconto dos dias pagos e não usados. O resto (menos créditos, anual para mensal, reativação) vale no fim do
  -- período pago, sem cobrança agora. Igual a resumoCompra (src/lib/compra.ts).
  if v_atual.gateway is not null then
    v_substitui := v_atual.id;
    v_upgrade := not (v_atual.ciclo = 'anual' and p_ciclo = 'mensal')
      and (v_plano.creditos > v_atual.creditos or (v_plano.id = v_atual.plano_id and v_atual.ciclo = 'mensal' and p_ciclo = 'anual'));
    if v_atual.pago_ate > now() then
      v_periodo := case when v_atual.ciclo = 'anual' then interval '1 year' else interval '1 month' end;
      if v_upgrade then
        v_desconto := floor(coalesce(v_atual.valor_moeda, 0) * least(1, extract(epoch from v_atual.pago_ate - now())
          / extract(epoch from v_atual.pago_ate - (v_atual.pago_ate - v_periodo))));
        -- o gateway não cobra menos que isto
        v_minimo := case p_moeda when 'BRL' then 500 else 100 end;
        v_desconto := greatest(0, least(v_desconto, v_valor - v_minimo));
      else
        v_inicia := v_atual.pago_ate;
      end if;
    end if;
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
                                moeda, valor, preco_brl, desconto, inicia_em, substitui)
  values (p_organizacao, p_usuario, case when p_moeda = 'BRL' then 'asaas' else 'stripe' end, v_plano.id, v_plano.nome,
          p_ciclo, v_usuarios, v_plano.creditos, p_moeda, v_valor, v_preco_brl, v_desconto, v_inicia, v_substitui)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'gateway', case when p_moeda = 'BRL' then 'asaas' else 'stripe' end,
    'plano', v_plano.nome, 'ciclo', p_ciclo, 'moeda', p_moeda, 'valor', v_valor, 'usuarios', v_usuarios,
    'creditos', v_plano.creditos, 'organizacao_nome', v_org.nome, 'organizacao_tipo', v_org.tipo,
    'anteriores', v_anteriores, 'desconto', v_desconto, 'inicia_em', v_inicia);
end;
$$;

-- Confirma uma troca que só vale no fim do período pago: marca a assinatura em vigor para terminar lá.
-- Devolve o que precisa ser cancelado no gateway (a assinatura em vigor e outra troca agendada antes).
create function public.pagamento_agendar(p_checkout uuid, p_assinatura_gw text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chk public.checkouts;
  v_substituidas jsonb;
begin
  select * into v_chk from public.checkouts where id = p_checkout and situacao = 'aberto' and inicia_em is not null for update;
  if not found then
    return jsonb_build_object('substituidas', '[]'::jsonb);
  end if;

  with outras as (
    update public.checkouts set situacao = 'cancelado', concluido_em = now()
    where organizacao_id = v_chk.organizacao_id and situacao = 'agendado'
    returning gateway, gateway_assinatura
  )
  select coalesce(jsonb_agg(x), '[]') into v_substituidas from (
    select gateway, gateway_assinatura from outras where gateway_assinatura is not null
    union all
    select gateway, gateway_id from public.assinaturas
    where organizacao_id = v_chk.organizacao_id and fim is null and gateway is not null and cancelar_em is null
  ) x;

  update public.checkouts set situacao = 'agendado', gateway_assinatura = coalesce(p_assinatura_gw, gateway_assinatura)
  where id = v_chk.id;
  update public.assinaturas
  set cancelar_em = least(coalesce(cancelar_em, v_chk.inicia_em), v_chk.inicia_em),
      cancelar_motivo = 'Troca de plano'
  where organizacao_id = v_chk.organizacao_id and fim is null and gateway is not null;
  return jsonb_build_object('substituidas', v_substituidas, 'inicia_em', v_chk.inicia_em);
end;
$$;

create or replace function public.pagamento_registrar(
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
  v_substituidas jsonb := '[]';
  v_adiado boolean := false;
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

  -- primeiro pagamento confirmado: nasce a assinatura. Troca agendada paga antes da data fica guardada até lá.
  -- (A fatura de valor zero do período de espera do Stripe não chega aqui: o stripe-webhook a ignora.)
  if p_situacao = 'pago' and v_ass.id is null then
    if v_chk.situacao = 'agendado' and v_chk.inicia_em > now() then
      update public.checkouts set cobre_agendado = v_cobre where id = v_chk.id;
      v_adiado := true;
    else
      v_substituidas := public.assinatura_ativar(v_chk.id, v_cobre, p_assinatura_gw);
      select * into v_ass from public.assinaturas where gateway = p_gateway and gateway_id = coalesce(p_assinatura_gw, v_chk.gateway_assinatura);
      v_nova := true;
    end if;
  elsif p_situacao = 'pago' and v_ass.fim is null and v_cobre is not null then
    update public.assinaturas set pago_ate = greatest(coalesce(pago_ate, v_cobre), v_cobre) where id = v_ass.id;
    perform public.creditos_processar(v_org);
  end if;

  -- a primeira fatura venceu sem pagamento: o pedido expira e a Edge Function cancela a assinatura no gateway
  if p_situacao in ('atrasado', 'cancelado') and v_ass.id is null and not v_adiado and v_chk.situacao in ('aberto', 'agendado') then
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
    'gateway_assinatura', coalesce(p_assinatura_gw, v_chk.gateway_assinatura), 'substituidas', v_substituidas);
end;
$$;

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
    ),
    'troca', (
      select jsonb_build_object('id', c.id, 'plano_id', c.plano_id, 'plano', c.plano_nome, 'ciclo', c.ciclo, 'moeda', c.moeda,
                                'valor', c.valor, 'url', c.url, 'inicia_em', c.inicia_em, 'pago', c.cobre_agendado is not null)
      from public.checkouts c
      where c.organizacao_id = o.id and c.situacao = 'agendado'
      order by c.criado_em desc limit 1
    )
  ) order by o.tipo desc, o.nome), '[]'::jsonb)
  from public.organizacao_membros m
  join public.organizacoes o on o.id = m.organizacao_id
  where m.usuario_id = (select auth.uid());
$$;

-- o pedido agendado também fecha quando a assinatura dele é cancelada no gateway antes da data
create or replace function public.pagamento_cancelamento(p_gateway text, p_assinatura_gw text, p_motivo text, p_imediato boolean)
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
    where gateway = p_gateway and gateway_assinatura = p_assinatura_gw and situacao in ('aberto', 'agendado');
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

revoke execute on function public.assinatura_ativar(uuid, timestamptz, text) from public, anon, authenticated;
revoke execute on function public.pagamento_agendar(uuid, text) from public, anon, authenticated;
grant execute on function public.pagamento_agendar(uuid, text) to service_role;
