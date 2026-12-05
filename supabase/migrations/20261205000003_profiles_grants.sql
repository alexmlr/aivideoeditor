-- O projeto não concede privilégios automáticos em tabelas novas: a RLS filtra as linhas,
-- mas o papel authenticated precisa do GRANT para alcançar a tabela.
grant select on public.profiles to authenticated;
grant update (nome, role, ativo) on public.profiles to authenticated;
