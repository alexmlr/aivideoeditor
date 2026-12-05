-- As Edge Functions usam service_role: sem GRANT ela não alcança a tabela (o projeto não concede automático).
grant select, update on public.profiles to service_role;
