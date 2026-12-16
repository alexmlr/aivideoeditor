-- Um número só por organização: o total de vagas (o gestor ocupa uma). Vem do pacote comprado e aumenta
-- quando o gestor compra mais usuários, sem teto de compra. Substitui usuarios_plano + usuarios_extras.

alter table public.organizacoes add column vagas int not null default 1 check (vagas >= 1);
update public.organizacoes set vagas = usuarios_plano + usuarios_extras;
alter table public.organizacoes drop constraint organizacoes_individual_um_usuario;
alter table public.organizacoes drop column usuarios_plano, drop column usuarios_extras;
alter table public.organizacoes
  add constraint organizacoes_individual_uma_vaga check (tipo = 'corporativo' or vagas = 1);

create or replace function public.conferir_limite_membros()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vagas int;
  v_total int;
begin
  select vagas into v_vagas from public.organizacoes where id = new.organizacao_id for update;
  select count(*) into v_total
  from public.organizacao_membros where organizacao_id = new.organizacao_id;
  if v_total >= v_vagas then
    raise exception 'Todas as vagas da organização estão em uso (%).', v_vagas using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop function public.admin_org_criar(text, uuid, int, int);
drop function public.admin_org_salvar_empresa(uuid, text, int, int);

create function public.admin_org_criar(p_nome text, p_gestor uuid, p_vagas int)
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
  insert into public.organizacoes (nome, tipo, vagas)
  values (btrim(p_nome), 'corporativo', p_vagas)
  returning id into v_org;
  insert into public.organizacao_membros (organizacao_id, usuario_id, papel) values (v_org, p_gestor, 'gestor');
  return v_org;
end;
$$;

-- Muda nome e vagas de uma empresa. Numa organização individual, é a conversão para corporativo.
create function public.admin_org_salvar_empresa(p_organizacao uuid, p_nome text, p_vagas int)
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
  if p_vagas < v_total then
    raise exception 'A empresa já tem % usuários: as vagas não podem ser menos que isso.', v_total;
  end if;
  update public.organizacoes
  set nome = btrim(p_nome), tipo = 'corporativo', vagas = p_vagas
  where id = p_organizacao;
end;
$$;

revoke execute on function public.admin_org_criar(text, uuid, int) from public, anon;
revoke execute on function public.admin_org_salvar_empresa(uuid, text, int) from public, anon;
grant execute on function public.admin_org_criar(text, uuid, int) to authenticated;
grant execute on function public.admin_org_salvar_empresa(uuid, text, int) to authenticated;
