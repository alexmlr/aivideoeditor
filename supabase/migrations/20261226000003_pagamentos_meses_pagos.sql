-- Correção: quem paga a primeira fatura antes do vencimento tem pago_ate (vencimento + 1 ciclo) algumas horas depois
-- de início + 1 mês, e o 2º mês de créditos entrava sem a 2ª fatura paga. Um mês (depois do primeiro) só conta como
-- pago se o período pago passar do começo dele em mais de 5 dias.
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
