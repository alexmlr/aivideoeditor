-- Senha provisória (contas criadas pelo admin) e 2 fatores obrigatório para os poderes de admin.

alter table public.profiles add column trocar_senha boolean not null default false;

-- Admin só vale com sessão verificada pelo segundo fator (aal2): sem o código do Authenticator,
-- a conta de admin enxerga só o próprio perfil, como um usuário comum.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'admin' and ativo
    );
$$;

-- O próprio usuário marca que já trocou a senha provisória.
create function public.senha_trocada()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set trocar_senha = false where id = (select auth.uid());
$$;

revoke execute on function public.senha_trocada() from public, anon;
grant execute on function public.senha_trocada() to authenticated;
