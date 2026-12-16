-- Organizações e membros. Toda conta pertence a pelo menos uma organização: a conta individual é uma
-- organização de 1 pessoa, e virar corporativo é mudar o tipo e adicionar membros.
-- Uma pessoa pode estar em várias organizações. Cada organização tem um único gestor, que só o admin da
-- plataforma troca. Estes papéis não têm relação com profiles.role (admin/user da plataforma).

create type public.organizacao_tipo as enum ('individual', 'corporativo');
create type public.organizacao_papel as enum ('gestor', 'editor');

create table public.organizacoes (
  id uuid primary key default gen_random_uuid(),
  -- Vazio na individual: a tela mostra o nome da pessoa.
  nome text check (char_length(btrim(nome)) between 1 and 80),
  tipo public.organizacao_tipo not null default 'individual',
  created_at timestamptz not null default now(),
  constraint organizacoes_corporativo_tem_nome check (tipo = 'individual' or nome is not null)
);

create table public.organizacao_membros (
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  papel public.organizacao_papel not null default 'editor',
  created_at timestamptz not null default now(),
  primary key (organizacao_id, usuario_id)
);

create index organizacao_membros_usuario_idx on public.organizacao_membros (usuario_id);
create unique index organizacao_membros_um_gestor_idx on public.organizacao_membros (organizacao_id)
  where papel = 'gestor';

alter table public.organizacoes enable row level security;
alter table public.organizacao_membros enable row level security;
revoke all on public.organizacoes, public.organizacao_membros from anon, authenticated;

-- Pela API só se lê. As mudanças (equipe, convites, troca de gestor) virão por funções com as regras.
grant select on public.organizacoes, public.organizacao_membros to authenticated;
grant select, insert, update, delete on public.organizacoes, public.organizacao_membros to service_role;

-- security definer: consultam os membros sem passar pela RLS, evitando recursão nas políticas.
-- Conta bloqueada (ativo = false) não conta como membro.
create function public.eh_membro(p_organizacao uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organizacao_membros m
    join public.profiles p on p.id = m.usuario_id
    where m.organizacao_id = p_organizacao and m.usuario_id = (select auth.uid()) and p.ativo
  );
$$;

create function public.eh_gestor(p_organizacao uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organizacao_membros m
    join public.profiles p on p.id = m.usuario_id
    where m.organizacao_id = p_organizacao and m.usuario_id = (select auth.uid())
      and m.papel = 'gestor' and p.ativo
  );
$$;

revoke execute on function public.eh_membro(uuid) from public, anon;
revoke execute on function public.eh_gestor(uuid) from public, anon;
grant execute on function public.eh_membro(uuid) to authenticated;
grant execute on function public.eh_gestor(uuid) to authenticated;

create policy "organizacoes: membro lê as suas, admin lê todas"
  on public.organizacoes for select to authenticated
  using (public.eh_membro(id) or (select public.is_admin()));

create policy "organizacao_membros: membro lê a equipe, admin lê todas"
  on public.organizacao_membros for select to authenticated
  using (public.eh_membro(organizacao_id) or (select public.is_admin()));

-- Uso interno (gatilho e carga inicial).
create function public.criar_organizacao_individual(p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  insert into public.organizacoes (tipo) values ('individual') returning id into v_org;
  insert into public.organizacao_membros (organizacao_id, usuario_id, papel) values (v_org, p_usuario, 'gestor');
end;
$$;

revoke execute on function public.criar_organizacao_individual(uuid) from public, anon, authenticated;

-- Conta nova: perfil (como antes) e a organização individual.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  perform public.criar_organizacao_individual(new.id);
  return new;
end;
$$;

-- Contas que já existiam.
select public.criar_organizacao_individual(p.id)
from public.profiles p
where not exists (
  select 1 from public.organizacao_membros m where m.usuario_id = p.id and m.papel = 'gestor'
);
