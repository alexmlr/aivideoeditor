-- Analytics, aba Recebimentos: o dinheiro que de fato entrou (faturas das assinaturas e compras de créditos avulsos),
-- o que está atrasado ou por vencer e os estornos. Só leitura. Valores em centavos de real; cobrança em dólar é
-- convertida pelo câmbio do pedido (o mesmo que a plataforma usou ao vender).
create function public.analytics_recebimentos(p_de date, p_ate date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_de timestamptz := p_de::timestamp at time zone 'America/Sao_Paulo';
  v_ate timestamptz := (p_ate + 1)::timestamp at time zone 'America/Sao_Paulo';
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_dolar numeric := (select dolar from public.cobranca_config);
  v_r jsonb;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 731 then
    raise exception 'Período inválido.';
  end if;

  with tudo as (
    select 'assinatura' as tipo, p.organizacao_id, p.gateway, p.meio, p.situacao, p.moeda, p.valor,
      case when p.moeda = 'BRL' then p.valor
        else round(p.valor * coalesce((select c.preco_brl::numeric / c.valor from public.checkouts c where c.id = p.checkout_id), v_dolar))::int
      end as brl,
      p.pago_em, p.vencimento, p.fatura_url
    from public.pagamentos p
    union all
    select 'avulso', c.organizacao_id, c.gateway, c.meio, c.situacao, c.moeda, c.valor, c.preco_brl,
      c.pago_em, null::date, c.url
    from public.creditos_compras c
    where c.situacao in ('pago', 'estornado')
  ),
  dados as (
    select t.*, (t.pago_em at time zone 'America/Sao_Paulo')::date as dia,
      coalesce(o.nome, (select coalesce(pf.nome, pf.email) from public.organizacao_membros m join public.profiles pf on pf.id = m.usuario_id
                        where m.organizacao_id = o.id and m.papel = 'gestor' limit 1)) as nome
    from tudo t join public.organizacoes o on o.id = t.organizacao_id
  ),
  recebidos as (select * from dados where situacao = 'pago' and pago_em >= v_de and pago_em < v_ate)
  select jsonb_build_object(
    'total', coalesce((select sum(brl) from recebidos), 0),
    'quantidade', (select count(*) from recebidos),
    'assinaturas', coalesce((select sum(brl) from recebidos where tipo = 'assinatura'), 0),
    'avulsos', coalesce((select sum(brl) from recebidos where tipo = 'avulso'), 0),
    'anterior', coalesce((select sum(brl) from dados where situacao = 'pago' and pago_em >= v_de - (v_ate - v_de) and pago_em < v_de), 0),
    -- atrasado e a vencer são a situação de hoje, não do período
    'atrasado', coalesce((select sum(brl) from dados where situacao = 'atrasado'), 0),
    'a_vencer', coalesce((select sum(brl) from dados where situacao = 'pendente' and vencimento between v_hoje and v_hoje + 30), 0),
    'estornado', coalesce((select sum(brl) from dados where situacao = 'estornado' and pago_em >= v_de and pago_em < v_ate), 0),
    'estornos', (select count(*) from dados where situacao = 'estornado' and pago_em >= v_de and pago_em < v_ate),
    'dias', coalesce((select jsonb_agg(x) from (select dia, tipo, sum(brl) as valor from recebidos group by dia, tipo order by dia) x), '[]'),
    'gateways', coalesce((select jsonb_agg(x) from (
        select gateway, count(*) as quantidade, sum(brl) as total from recebidos group by gateway order by sum(brl) desc) x), '[]'),
    'meios', coalesce((select jsonb_agg(x) from (
        select meio, count(*) as quantidade, sum(brl) as total from recebidos group by meio order by sum(brl) desc) x), '[]'),
    'atrasados', coalesce((select jsonb_agg(x) from (
        select nome, tipo, moeda, valor, vencimento, fatura_url from dados where situacao = 'atrasado' order by vencimento nulls last limit 50) x), '[]'),
    'ultimos', coalesce((select jsonb_agg(x) from (
        select nome, tipo, moeda, valor, meio, gateway, pago_em, fatura_url from recebidos order by pago_em desc limit 30) x), '[]')
  ) into v_r;
  return v_r;
end;
$$;

revoke execute on function public.analytics_recebimentos(date, date) from public, anon;
grant execute on function public.analytics_recebimentos(date, date) to authenticated;
