-- Cobrança do uso de IA em créditos (decidido com o Gabriel em 20/12/2026):
--   créditos = custo real em dólar × câmbio × fator ÷ valor do crédito
--   com os valores iniciais (fator 3, crédito a R$ 0,10): créditos = custo em reais × 30.
-- O saldo passa a ter duas casas decimais, para cobrar exatamente o fator também nos usos pequenos; a tela arredonda.
-- Cada linha de consumo_ia que deu certo desconta os créditos da organização na hora da gravação. Quem grava o
-- consumo continua sendo quem já gravava (Edge Functions e consumo_transcricao): nada muda nelas.
-- Sem saldo suficiente, sai o que houver: a conferência antes do uso é do editor (creditos_disponiveis).

-- 1) Saldo com casas decimais
alter table public.creditos_lotes
  alter column quantidade type numeric(14, 2),
  alter column restante type numeric(14, 2);
alter table public.creditos_movimentos
  alter column quantidade type numeric(14, 2),
  -- de qual uso de IA veio a saída
  add column consumo_id bigint;

-- 2) Etapa "audio" (Melhorar áudio com IA, função isolar-voz), que o banco ainda recusava
alter table public.consumo_ia drop constraint consumo_ia_etapa_check;
alter table public.consumo_ia add constraint consumo_ia_etapa_check
  check (etapa in ('transcricao', 'decupagem', 'insert', 'motion', 'audio'));
-- créditos descontados por esta chamada (vazio = não cobrou: falhou, sem organização ou erro na cobrança)
alter table public.consumo_ia add column creditos numeric(14, 2);

-- 3) Configuração da cobrança (uma linha só, editada pelo admin)
create table public.cobranca_config (
  id boolean primary key default true check (id),
  -- quantas vezes o custo real o cliente paga
  fator numeric(6, 2) not null default 3 check (fator between 1 and 50),
  -- quanto vale 1 crédito para o cliente, em reais
  valor_credito numeric(10, 4) not null default 0.10 check (valor_credito between 0.0001 and 1000),
  -- reais por dólar usados na conversão do custo (as APIs cobram em dólar)
  dolar numeric(8, 4) not null default 5.74 check (dolar between 1 and 100),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
insert into public.cobranca_config default values;

alter table public.cobranca_config enable row level security;
revoke all on public.cobranca_config from anon, authenticated;
grant select, update (fator, valor_credito, dolar) on public.cobranca_config to authenticated;
grant select, update on public.cobranca_config to service_role;
create policy "cobranca_config: só admin lê" on public.cobranca_config for select to authenticated
  using ((select public.is_admin()));
create policy "cobranca_config: só admin muda" on public.cobranca_config for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create function public.cobranca_config_carimbo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := (select auth.uid());
  return new;
end;
$$;
create trigger cobranca_config_carimbo before update on public.cobranca_config
  for each row execute function public.cobranca_config_carimbo();

-- Créditos por dólar de custo (com os valores iniciais: 5,74 × 3 ÷ 0,10 = 172,2).
create function public.creditos_por_dolar()
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(dolar * fator / valor_credito, 4) from public.cobranca_config;
$$;

-- 4) Retirada com casas decimais. Recriada porque o tipo da quantidade mudou.
drop function public.creditos_retirar(uuid, int, text, text);
create function public.creditos_retirar(p_organizacao uuid, p_quantidade numeric, p_tipo text, p_descricao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_falta numeric := p_quantidade;
  v_lote public.creditos_lotes;
  v_tira numeric;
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

-- Uso interno: desconta um uso de IA, primeiro dos lotes que vencem antes. Se o saldo não cobre tudo, sai o que
-- houver (o uso já aconteceu). Devolve quanto saiu.
create function public.creditos_cobrar(p_organizacao uuid, p_quantidade numeric, p_descricao text, p_usuario uuid, p_consumo bigint)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_falta numeric := round(p_quantidade, 2);
  v_saiu numeric := 0;
  v_lote public.creditos_lotes;
  v_tira numeric;
begin
  if v_falta is null or v_falta <= 0 then
    return 0;
  end if;
  perform public.creditos_processar(p_organizacao);
  for v_lote in
    select * from public.creditos_lotes
    where organizacao_id = p_organizacao and restante > 0 and inicio <= now() and (expira_em is null or expira_em > now())
    order by expira_em nulls last, id
    for update
  loop
    exit when v_falta = 0;
    v_tira := least(v_falta, v_lote.restante);
    update public.creditos_lotes set restante = restante - v_tira where id = v_lote.id;
    insert into public.creditos_movimentos (organizacao_id, lote_id, tipo, origem, quantidade, descricao, autor_id, consumo_id)
    values (p_organizacao, v_lote.id, 'uso', v_lote.origem, -v_tira, left(p_descricao, 200), p_usuario, p_consumo);
    v_falta := v_falta - v_tira;
    v_saiu := v_saiu + v_tira;
  end loop;
  return v_saiu;
end;
$$;

-- 5) Cada consumo gravado: preenche a organização (como antes) e, se deu certo, cobra os créditos.
-- Um erro na cobrança não pode impedir a gravação do consumo: fica sem créditos e vai para o log.
create or replace function public.consumo_ia_organizacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text;
begin
  if new.organizacao_id is null and new.usuario_id is not null then
    new.organizacao_id := public.organizacao_do_consumo(new.usuario_id);
  end if;
  if new.ok and new.custo_usd > 0 and new.organizacao_id is not null then
    v_nome := case new.etapa
      when 'transcricao' then 'Transcrição' when 'decupagem' then 'Decupagem' when 'insert' then 'Inserts'
      when 'motion' then 'Motion' when 'audio' then 'Melhorar áudio com IA' else new.etapa end;
    begin
      new.creditos := public.creditos_cobrar(
        new.organizacao_id,
        new.custo_usd * public.creditos_por_dolar(),
        v_nome || coalesce(' · ' || nullif(btrim(new.projeto_nome), ''), ''),
        new.usuario_id,
        new.id
      );
    exception when others then
      raise warning 'cobrança do consumo %: %', new.id, sqlerrm;
      new.creditos := null;
    end;
  end if;
  return new;
end;
$$;

-- 6) Saldo com casas decimais e a organização que paga o uso de IA de quem pergunta ("cobra").
create or replace function public.creditos_saldo(p_organizacao uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orgs uuid[];
  v_org uuid;
  v_paga uuid := public.organizacao_do_consumo((select auth.uid()));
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
    select o.id, o.tipo, o.nome, o.id = v_paga as cobra,
      coalesce(sum(l.restante), 0) as restante,
      coalesce(sum(l.quantidade), 0) as total,
      coalesce(sum(l.restante) filter (where l.origem = 'plano'), 0) as plano,
      coalesce(sum(l.restante) filter (where l.origem = 'bonus'), 0) as bonus,
      coalesce(sum(l.restante) filter (where l.origem = 'manual'), 0) as manual,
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

-- 7) Para o editor: quem paga o uso de IA de quem está logado, o saldo dela e quantos créditos vale cada dólar de
-- custo. Estimativa em créditos = custo estimado em dólar × creditos_por_dolar.
create function public.creditos_disponiveis()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.organizacao_do_consumo((select auth.uid()));
begin
  if (select auth.uid()) is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  if v_org is null then
    return jsonb_build_object('organizacao', null, 'saldo', 0, 'creditos_por_dolar', public.creditos_por_dolar());
  end if;
  perform public.creditos_processar(v_org);
  return jsonb_build_object(
    'organizacao', v_org,
    'saldo', (select coalesce(sum(restante), 0) from public.creditos_lotes
              where organizacao_id = v_org and restante > 0 and inicio <= now() and (expira_em is null or expira_em > now())),
    'creditos_por_dolar', public.creditos_por_dolar()
  );
end;
$$;

-- Para as Edge Functions (service_role): o usuário tem saldo para um uso que deve custar p_custo_usd?
create function public.creditos_conferir(p_usuario uuid, p_custo_usd numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.organizacao_do_consumo(p_usuario);
  v_saldo numeric := 0;
  v_precisa numeric := round(greatest(coalesce(p_custo_usd, 0), 0) * public.creditos_por_dolar(), 2);
begin
  if v_org is not null then
    perform public.creditos_processar(v_org);
    select coalesce(sum(restante), 0) into v_saldo from public.creditos_lotes
    where organizacao_id = v_org and restante > 0 and inicio <= now() and (expira_em is null or expira_em > now());
  end if;
  return jsonb_build_object('organizacao', v_org, 'saldo', v_saldo, 'precisa', v_precisa, 'ok', v_saldo >= v_precisa and v_saldo > 0);
end;
$$;

revoke execute on function public.creditos_retirar(uuid, numeric, text, text) from public, anon, authenticated;
revoke execute on function public.creditos_cobrar(uuid, numeric, text, uuid, bigint) from public, anon, authenticated;
revoke execute on function public.cobranca_config_carimbo() from public, anon, authenticated;
revoke execute on function public.creditos_por_dolar() from public, anon;
revoke execute on function public.creditos_disponiveis() from public, anon;
revoke execute on function public.creditos_conferir(uuid, numeric) from public, anon, authenticated;
grant execute on function public.creditos_retirar(uuid, numeric, text, text) to service_role;
grant execute on function public.creditos_cobrar(uuid, numeric, text, uuid, bigint) to service_role;
grant execute on function public.creditos_por_dolar() to authenticated, service_role;
grant execute on function public.creditos_disponiveis() to authenticated;
grant execute on function public.creditos_conferir(uuid, numeric) to service_role;
