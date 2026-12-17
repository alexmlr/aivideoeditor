-- Convites por link para entrar numa empresa. O link só serve para o e-mail convidado, vale 7 dias e uma vez.
-- O banco guarda só o hash do código: o link aparece uma única vez, e "novo link" troca o código.

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) <= 254),
  token_hash text not null unique,
  criado_por uuid references public.profiles (id) on delete set null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '7 days',
  aceito_em timestamptz,
  aceito_por uuid references public.profiles (id) on delete set null
);

create unique index convites_um_pendente_idx on public.convites (organizacao_id, email) where aceito_em is null;

alter table public.convites enable row level security;
revoke all on public.convites from anon, authenticated;
-- sem token_hash
grant select (id, organizacao_id, email, criado_por, criado_em, expira_em, aceito_em, aceito_por)
  on public.convites to authenticated;
grant select, insert, update, delete on public.convites to service_role;

create policy "convites: gestor e admin leem"
  on public.convites for select to authenticated
  using (public.eh_gestor(organizacao_id) or (select public.is_admin()));

-- Cria o convite, ou troca o link e renova o prazo se já há um pendente para o e-mail. Devolve o código do link.
create function public.convite_criar(p_organizacao uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_ocupadas int;
begin
  if not (public.eh_gestor(p_organizacao) or public.is_admin()) then
    raise exception 'Somente o gestor pode convidar.' using errcode = '42501';
  end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or char_length(v_email) > 254 then
    raise exception 'E-mail inválido.';
  end if;
  select * into v_org from public.organizacoes where id = p_organizacao for update;
  if v_org.tipo is distinct from 'corporativo' then
    raise exception 'Só empresas podem convidar pessoas.';
  end if;
  if exists (
    select 1 from public.organizacao_membros m join public.profiles p on p.id = m.usuario_id
    where m.organizacao_id = p_organizacao and lower(p.email) = v_email
  ) then
    raise exception 'Esta pessoa já faz parte da equipe.';
  end if;

  -- convite pendente reserva a vaga (o deste e-mail não conta: vai ser trocado)
  select (select count(*) from public.organizacao_membros where organizacao_id = p_organizacao)
       + (select count(*) from public.convites
          where organizacao_id = p_organizacao and aceito_em is null and expira_em > now() and email <> v_email)
  into v_ocupadas;
  if v_ocupadas >= v_org.vagas then
    raise exception 'Todas as vagas estão em uso ou reservadas por convites.';
  end if;

  insert into public.convites (organizacao_id, email, token_hash, criado_por)
  values (p_organizacao, v_email, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), (select auth.uid()))
  on conflict (organizacao_id, email) where aceito_em is null
  do update set token_hash = excluded.token_hash, criado_por = excluded.criado_por,
                criado_em = now(), expira_em = now() + interval '7 days';
  return v_token;
end;
$$;

create function public.convite_cancelar(p_convite uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select organizacao_id into v_org from public.convites where id = p_convite and aceito_em is null;
  if v_org is null or not (public.eh_gestor(v_org) or public.is_admin()) then
    raise exception 'Convite não encontrado.' using errcode = '42501';
  end if;
  delete from public.convites where id = p_convite and aceito_em is null;
end;
$$;

-- O que a página do convite mostra. Só quem tem o link chega aqui, com ou sem login. Sem linha = link inválido.
create function public.convite_ver(p_token text)
returns table (empresa text, email text, tem_conta boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select o.nome, c.email, exists (select 1 from public.profiles p where lower(p.email) = c.email)
  from public.convites c join public.organizacoes o on o.id = c.organizacao_id
  where c.token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and c.aceito_em is null and c.expira_em > now();
$$;

-- Uso interno e da Edge Function convite-conta: coloca a pessoa na empresa. O gatilho de vagas confere o limite.
create function public.convite_concluir(p_token text, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_convite public.convites;
begin
  select * into v_convite from public.convites
  where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and aceito_em is null and expira_em > now()
  for update;
  if not found then
    raise exception 'Este convite não vale mais. Peça um link novo ao gestor.';
  end if;
  if not exists (select 1 from public.profiles where id = p_usuario and ativo and lower(email) = v_convite.email) then
    raise exception 'Este convite é para outro e-mail.' using errcode = '42501';
  end if;
  insert into public.organizacao_membros (organizacao_id, usuario_id, papel)
  values (v_convite.organizacao_id, p_usuario, 'editor')
  on conflict do nothing;
  update public.convites set aceito_em = now(), aceito_por = p_usuario where id = v_convite.id;
end;
$$;

-- Quem já tem conta aceita logado.
create function public.convite_aceitar(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.convite_concluir(p_token, (select auth.uid()));
$$;

revoke execute on function public.convite_criar(uuid, text) from public, anon;
revoke execute on function public.convite_cancelar(uuid) from public, anon;
revoke execute on function public.convite_ver(text) from public;
revoke execute on function public.convite_concluir(text, uuid) from public, anon, authenticated;
revoke execute on function public.convite_aceitar(text) from public, anon;
grant execute on function public.convite_criar(uuid, text) to authenticated;
grant execute on function public.convite_cancelar(uuid) to authenticated;
grant execute on function public.convite_ver(text) to anon, authenticated, service_role;
grant execute on function public.convite_concluir(text, uuid) to service_role;
grant execute on function public.convite_aceitar(text) to authenticated;
