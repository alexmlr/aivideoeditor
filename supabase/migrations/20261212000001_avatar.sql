-- Avatar do usuário: arquivo no bucket público "avatar" (jpeg/png até 200 KB, configurado no bucket),
-- numa pasta com o id da pessoa: avatar/<uid>/<arquivo>. O perfil guarda só o caminho.

alter table public.profiles add column avatar text;

-- Cada pessoa só envia, lê a listagem e apaga arquivos da própria pasta.
-- A leitura das imagens é pública (o bucket é público), pela URL pública.
create policy "avatar: enviar na própria pasta"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatar: ver a própria pasta"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatar: apagar da própria pasta"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatar' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- O usuário comum não altera a tabela profiles (só o admin). Estas funções mudam apenas
-- os campos do próprio perfil que a pessoa pode editar.
create function public.perfil_definir_avatar(p_caminho text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_caminho is not null and split_part(p_caminho, '/', 1) <> (select auth.uid())::text then
    raise exception 'Caminho de avatar inválido';
  end if;
  update public.profiles set avatar = p_caminho where id = (select auth.uid());
end;
$$;

create function public.perfil_definir_nome(p_nome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_nome is not null and char_length(btrim(p_nome)) > 80 then
    raise exception 'Nome muito longo';
  end if;
  update public.profiles set nome = nullif(btrim(p_nome), '') where id = (select auth.uid());
end;
$$;

revoke execute on function public.perfil_definir_avatar(text) from public, anon;
revoke execute on function public.perfil_definir_nome(text) from public, anon;
grant execute on function public.perfil_definir_avatar(text) to authenticated;
grant execute on function public.perfil_definir_nome(text) to authenticated;
