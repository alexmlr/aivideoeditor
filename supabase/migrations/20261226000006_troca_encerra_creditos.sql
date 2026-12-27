-- Decidido em 26/12/2026: no upgrade, o que sobrou dos créditos do plano anterior é encerrado (o desconto em dinheiro
-- já devolve os dias não usados) e entram os do plano novo. Bônus e créditos avulsos continuam. O gatilho volta a ser
-- o original: assinatura encerrada, créditos do plano encerrados.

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
