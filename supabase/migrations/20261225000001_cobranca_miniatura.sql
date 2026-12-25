-- Nome da etapa "miniatura" (Miniatura com IA, função higgsfield) no extrato de créditos. O resto da cobrança segue
-- igual ao de 20261220000004_cobranca_ia.sql.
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
      when 'motion' then 'Motion' when 'audio' then 'Melhorar áudio com IA' when 'miniatura' then 'Miniatura com IA'
      else new.etapa end;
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
