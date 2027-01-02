-- Stripe como gateway principal (decidido em 01/01/2027): também cobra no Brasil, em reais. Antes, real ia para o Asaas.
-- Só muda o gateway gravado nos pedidos novos; o que já existe no Asaas continua sendo tratado por ele.
-- As duas funções são cópia da versão anterior, com essa troca. Os privilégios delas são mantidos (create or replace).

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
  values (p_organizacao, p_usuario, 'stripe', v_plano.id, v_plano.nome,
          p_ciclo, v_usuarios, v_plano.creditos, p_moeda, v_valor, v_preco_brl, v_desconto, v_inicia, v_substitui)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'gateway', 'stripe',
    'plano', v_plano.nome, 'ciclo', p_ciclo, 'moeda', p_moeda, 'valor', v_valor, 'usuarios', v_usuarios,
    'creditos', v_plano.creditos, 'organizacao_nome', v_org.nome, 'organizacao_tipo', v_org.tipo,
    'anteriores', v_anteriores, 'desconto', v_desconto, 'inicia_em', v_inicia);
end;
$$;

create or replace function public.creditos_compra_criar(p_usuario uuid, p_organizacao uuid, p_valor int, p_moeda text)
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
  values (p_organizacao, p_usuario, 'stripe', p_moeda, p_valor, v_brl, v_creditos)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'gateway', 'stripe', 'valor', p_valor, 'creditos', v_creditos,
    'organizacao_nome', v_org.nome, 'organizacao_tipo', v_org.tipo);
end;
$$;
