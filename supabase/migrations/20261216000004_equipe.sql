-- Tela Equipe: membros de uma organização com nome e foto, e remoção pelo gestor.
-- São funções porque cada pessoa só lê o próprio perfil em profiles: aqui saem apenas os campos da equipe.

create function public.equipe_listar(p_organizacao uuid)
returns table (usuario_id uuid, nome text, email text, avatar text, ativo boolean, papel public.organizacao_papel, entrou_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.eh_membro(p_organizacao) or public.is_admin()) then
    raise exception 'Você não faz parte desta organização.' using errcode = '42501';
  end if;
  return query
    select p.id, p.nome, p.email, p.avatar, p.ativo, m.papel, m.created_at
    from public.organizacao_membros m
    join public.profiles p on p.id = m.usuario_id
    where m.organizacao_id = p_organizacao
    order by (m.papel = 'gestor') desc, lower(coalesce(p.nome, p.email));
end;
$$;

-- Tira a pessoa da empresa e libera a vaga. A conta dela e a organização individual continuam.
create function public.equipe_remover(p_organizacao uuid, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel public.organizacao_papel;
begin
  if not (public.eh_gestor(p_organizacao) or public.is_admin()) then
    raise exception 'Somente o gestor pode remover pessoas.' using errcode = '42501';
  end if;
  select papel into v_papel from public.organizacao_membros
  where organizacao_id = p_organizacao and usuario_id = p_usuario for update;
  if not found then
    raise exception 'Esta pessoa não faz mais parte da equipe.';
  end if;
  if v_papel = 'gestor' then
    raise exception 'O gestor não pode ser removido.';
  end if;
  delete from public.organizacao_membros where organizacao_id = p_organizacao and usuario_id = p_usuario;
end;
$$;

revoke execute on function public.equipe_listar(uuid) from public, anon;
revoke execute on function public.equipe_remover(uuid, uuid) from public, anon;
grant execute on function public.equipe_listar(uuid) to authenticated;
grant execute on function public.equipe_remover(uuid, uuid) to authenticated;
