-- Chaves das APIs externas guardadas criptografadas no Supabase Vault (nome "api_<serviço>").
-- O admin grava e vê só o status (configurada, final, data); o valor só é lido pelo servidor (service_role).

create function public.chaves_servicos()
returns text[]
language sql
immutable
as $$ select array['elevenlabs', 'anthropic', 'pixabay', 'youtube'] $$;

create function public.chaves_status()
returns table (servico text, configurada boolean, final text, atualizada_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  return query
    select s.servico, v.id is not null, v.description, v.updated_at
    from unnest(public.chaves_servicos()) as s(servico)
    left join vault.secrets v on v.name = 'api_' || s.servico;
end;
$$;

create function public.chaves_salvar(p_servico text, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_valor text := btrim(coalesce(p_valor, ''));
  v_final text;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if not (p_servico = any (public.chaves_servicos())) then
    raise exception 'Serviço desconhecido: %', p_servico;
  end if;

  select id into v_id from vault.secrets where name = 'api_' || p_servico;

  if v_valor = '' then
    delete from vault.secrets where id = v_id;
    return;
  end if;

  v_final := '…' || right(v_valor, 4);
  if v_id is null then
    perform vault.create_secret(v_valor, 'api_' || p_servico, v_final);
  else
    perform vault.update_secret(v_id, v_valor, 'api_' || p_servico, v_final);
  end if;
end;
$$;

-- Leitura do valor: só para o servidor (Edge Functions com service_role).
create function public.chave_servidor(p_servico text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'api_' || p_servico;
$$;

revoke execute on function public.chaves_status() from public, anon;
revoke execute on function public.chaves_salvar(text, text) from public, anon;
revoke execute on function public.chave_servidor(text) from public, anon, authenticated;
grant execute on function public.chaves_status() to authenticated;
grant execute on function public.chaves_salvar(text, text) to authenticated;
grant execute on function public.chave_servidor(text) to service_role;
