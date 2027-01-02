-- Desconto do upgrade pelos créditos que sobraram (decidido em 02/01/2027), e não mais pelos dias que faltam:
--   desconto = valor pago × créditos do plano pagos e não usados ÷ créditos do plano pagos no ciclo, em dinheiro.
-- Bônus e créditos avulsos não entram na conta e continuam na conta da pessoa. No anual, os meses pagos que ainda não
-- começaram contam inteiros. As três funções alteradas são cópia da versão anterior, com essa troca (create or replace
-- mantém os privilégios).

comment on column public.checkouts.desconto is
  'Desconto da primeira cobrança (créditos pagos e não usados do plano anterior), em centavos da moeda.';

-- Quanto ainda vale, em centavos da moeda cobrada, o que a assinatura em vigor pagou em créditos e não usou.
-- Os meses seguem a mesma regra de creditos_processar; mês ainda sem lote lançado conta inteiro.
create function public.assinatura_sobra(p_assinatura uuid)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ass public.assinaturas;
  v_n int := 0;
  v_ini timestamptz;
  v_resto numeric;
  v_sobra numeric := 0;
begin
  select * into v_ass from public.assinaturas where id = p_assinatura and fim is null;
  if not found or v_ass.gateway is null or v_ass.creditos <= 0 or v_ass.pago_ate is null or v_ass.pago_ate <= now()
     or coalesce(v_ass.valor_moeda, 0) <= 0 then
    return 0;
  end if;
  loop
    v_ini := v_ass.inicio + make_interval(months => v_n);
    exit when v_n > 600 or (v_n > 0 and v_ini + interval '5 days' >= v_ass.pago_ate)
      or (v_ass.cancelar_em is not null and v_ini >= v_ass.cancelar_em);
    if v_ass.inicio + make_interval(months => v_n + 1) > now() then
      select restante into v_resto from public.creditos_lotes
      where assinatura_id = v_ass.id and periodo = v_n and origem = 'plano';
      v_sobra := v_sobra + case when found then v_resto else v_ass.creditos end;
    end if;
    v_n := v_n + 1;
  end loop;
  return floor(v_ass.valor_moeda * v_sobra / (v_ass.creditos * case when v_ass.ciclo = 'anual' then 12 else 1 end));
end;
$$;
revoke execute on function public.assinatura_sobra(uuid) from public, anon, authenticated;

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
  -- desconto em dinheiro dos créditos pagos e não usados. O resto (menos créditos, anual para mensal, reativação)
  -- vale no fim do período pago, sem cobrança agora. Igual a resumoCompra (src/lib/compra.ts).
  if v_atual.gateway is not null then
    v_substitui := v_atual.id;
    v_upgrade := not (v_atual.ciclo = 'anual' and p_ciclo = 'mensal')
      and (v_plano.creditos > v_atual.creditos or (v_plano.id = v_atual.plano_id and v_atual.ciclo = 'mensal' and p_ciclo = 'anual'));
    if v_atual.pago_ate > now() then
      if v_upgrade then
        -- o gateway não cobra menos que isto
        v_minimo := case p_moeda when 'BRL' then 500 else 100 end;
        v_desconto := greatest(0, least(public.assinatura_sobra(v_atual.id), v_valor - v_minimo));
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
  values (p_organizacao, p_usuario, 'stripe', v_plano.id, v_plano.nome,
          p_ciclo, v_usuarios, v_plano.creditos, p_moeda, v_valor, v_preco_brl, v_desconto, v_inicia, v_substitui)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'gateway', 'stripe',
    'plano', v_plano.nome, 'ciclo', p_ciclo, 'moeda', p_moeda, 'valor', v_valor, 'usuarios', v_usuarios,
    'creditos', v_plano.creditos, 'organizacao_nome', v_org.nome, 'organizacao_tipo', v_org.tipo,
    'anteriores', v_anteriores, 'desconto', v_desconto, 'inicia_em', v_inicia);
end;
$$;

-- O pedido passa a valer: encerra a assinatura em vigor e cria a nova. Devolve o que precisa ser cancelado no gateway.
-- Novo: créditos do plano anterior gastos entre o pedido com desconto e a confirmação (boleto leva dias) saem dos
-- créditos do plano novo, para não valerem duas vezes.
create or replace function public.assinatura_ativar(p_checkout uuid, p_cobre timestamptz, p_assinatura_gw text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chk public.checkouts;
  v_substituidas jsonb;
  v_id uuid;
  v_gasto numeric;
  v_lote public.creditos_lotes;
  v_tira numeric;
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

  if v_chk.desconto > 0 and v_chk.substitui is not null then
    select coalesce(sum(-m.quantidade), 0) into v_gasto
    from public.creditos_movimentos m join public.creditos_lotes l on l.id = m.lote_id
    where l.assinatura_id = v_chk.substitui and l.origem = 'plano' and m.tipo = 'uso' and m.criado_em >= v_chk.criado_em;
    select * into v_lote from public.creditos_lotes
    where assinatura_id = v_id and origem = 'plano' and periodo = 0 for update;
    v_tira := least(v_gasto, coalesce(v_lote.restante, 0));
    if v_tira > 0 then
      update public.creditos_lotes set restante = restante - v_tira where id = v_lote.id;
      insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao)
      values (v_chk.organizacao_id, v_lote.id, 'ajuste', 'plano', -v_tira, 'Usados do plano anterior depois do pedido de troca');
    end if;
  end if;
  return v_substituidas;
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
                                'pago_ate', a.pago_ate, 'cancelar_em', a.cancelar_em,
                                'sobra', public.assinatura_sobra(a.id))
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
