-- Limite de usuários por organização e as ações do admin da plataforma sobre organizações.
-- Limite = usuários incluídos no plano + usuários extras comprados à parte. Enquanto os planos não existem
-- (etapa 4), o admin informa os dois números; depois o primeiro virá do plano.

alter table public.organizacoes
  add column usuarios_plano int not null default 1 check (usuarios_plano between 1 and 10000),
  add column usuarios_extras int not null default 0 check (usuarios_extras between 0 and 10000),
  add constraint organizacoes_individual_um_usuario
    check (tipo = 'corporativo' or (usuarios_plano = 1 and usuarios_extras = 0));

-- Vale para qualquer caminho que adicione membros. O "for update" evita que dois convites
-- aceitos ao mesmo tempo passem do limite.
create function public.conferir_limite_membros()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limite int;
  v_total int;
begin
  select usuarios_plano + usuarios_extras into v_limite
  from public.organizacoes where id = new.organizacao_id for update;
  select count(*) into v_total
  from public.organizacao_membros where organizacao_id = new.organizacao_id;
  if v_total >= v_limite then
    raise exception 'A organização já está no limite de % usuário(s).', v_limite using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.conferir_limite_membros() from public, anon, authenticated;

create trigger organizacao_membros_limite
  before insert on public.organizacao_membros
  for each row execute function public.conferir_limite_membros();

-- Cria uma empresa já com o gestor, que precisa ter conta. A organização individual dele continua existindo.
create function public.admin_org_criar(p_nome text, p_gestor uuid, p_usuarios_plano int, p_usuarios_extras int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if nullif(btrim(p_nome), '') is null then
    raise exception 'Informe o nome da empresa.';
  end if;
  if not exists (select 1 from public.profiles where id = p_gestor and ativo) then
    raise exception 'O gestor precisa ter uma conta ativa.';
  end if;
  insert into public.organizacoes (nome, tipo, usuarios_plano, usuarios_extras)
  values (btrim(p_nome), 'corporativo', p_usuarios_plano, p_usuarios_extras)
  returning id into v_org;
  insert into public.organizacao_membros (organizacao_id, usuario_id, papel) values (v_org, p_gestor, 'gestor');
  return v_org;
end;
$$;

-- Muda nome e limite de uma empresa. Numa organização individual, é a conversão para corporativo:
-- a organização é a mesma (com o gestor e os projetos dela), só muda o tipo.
create function public.admin_org_salvar_empresa(p_organizacao uuid, p_nome text, p_usuarios_plano int, p_usuarios_extras int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if nullif(btrim(p_nome), '') is null then
    raise exception 'Informe o nome da empresa.';
  end if;
  perform 1 from public.organizacoes where id = p_organizacao for update;
  if not found then
    raise exception 'Organização não encontrada.';
  end if;
  select count(*) into v_total from public.organizacao_membros where organizacao_id = p_organizacao;
  if p_usuarios_plano + p_usuarios_extras < v_total then
    raise exception 'A organização já tem % usuários: o limite não pode ser menor que isso.', v_total;
  end if;
  update public.organizacoes
  set nome = btrim(p_nome), tipo = 'corporativo',
      usuarios_plano = p_usuarios_plano, usuarios_extras = p_usuarios_extras
  where id = p_organizacao;
end;
$$;

-- Troca o gestor (pedido do cliente por ticket). O anterior vira editor. Quem ainda não é membro entra,
-- se couber no limite.
create function public.admin_org_trocar_gestor(p_organizacao uuid, p_gestor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo public.organizacao_tipo;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  select tipo into v_tipo from public.organizacoes where id = p_organizacao for update;
  if not found then
    raise exception 'Organização não encontrada.';
  end if;
  if v_tipo <> 'corporativo' then
    raise exception 'A organização individual é sempre da própria pessoa.';
  end if;
  if not exists (select 1 from public.profiles where id = p_gestor and ativo) then
    raise exception 'O gestor precisa ter uma conta ativa.';
  end if;
  update public.organizacao_membros set papel = 'editor'
  where organizacao_id = p_organizacao and papel = 'gestor' and usuario_id <> p_gestor;
  update public.organizacao_membros set papel = 'gestor'
  where organizacao_id = p_organizacao and usuario_id = p_gestor;
  if not found then
    insert into public.organizacao_membros (organizacao_id, usuario_id, papel)
    values (p_organizacao, p_gestor, 'gestor');
  end if;
end;
$$;

revoke execute on function public.admin_org_criar(text, uuid, int, int) from public, anon;
revoke execute on function public.admin_org_salvar_empresa(uuid, text, int, int) from public, anon;
revoke execute on function public.admin_org_trocar_gestor(uuid, uuid) from public, anon;
grant execute on function public.admin_org_criar(text, uuid, int, int) to authenticated;
grant execute on function public.admin_org_salvar_empresa(uuid, text, int, int) to authenticated;
grant execute on function public.admin_org_trocar_gestor(uuid, uuid) to authenticated;
