-- Configurações gerais do site (admin): título e descrição da página, favicon e logomarca (clara e, opcional, escura).
-- Todos leem (a tela de login mostra a marca antes de entrar); só administradores alteram. As imagens ficam no bucket
-- público "marca", em favicon/, logo/ e logo_escuro/; a tabela guarda só o caminho.
-- Também guarda, no perfil de cada admin, a ordem que ele escolheu para os itens do menu Configurações.

create table public.site_config (
  id boolean primary key default true check (id),
  titulo text not null default 'Assistente Edição' check (char_length(btrim(titulo)) between 1 and 70),
  descricao text check (char_length(descricao) <= 200),
  favicon text check (favicon ~ '^favicon/[A-Za-z0-9._-]+$'),
  logo text check (logo ~ '^logo/[A-Za-z0-9._-]+$'),
  logo_escuro text check (logo_escuro ~ '^logo_escuro/[A-Za-z0-9._-]+$'),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
insert into public.site_config default values;

alter table public.site_config enable row level security;
create policy "site_config: todos leem" on public.site_config for select to anon, authenticated using (true);
create policy "site_config: admin altera" on public.site_config for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.site_config to anon, authenticated;
grant update (titulo, descricao, favicon, logo, logo_escuro) on public.site_config to authenticated;

create function public.site_config_carimbo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := (select auth.uid());
  return new;
end;
$$;
create trigger site_config_carimbo before update on public.site_config
  for each row execute function public.site_config_carimbo();

-- Bucket público: leitura pela URL pública; enviar, trocar e apagar só o admin. Até 1 MB; PNG, JPG e SVG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 1048576, array['image/png', 'image/jpeg', 'image/svg+xml']);

create policy "marca: admin envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'marca' and public.is_admin());
create policy "marca: admin lista" on storage.objects for select to authenticated
  using (bucket_id = 'marca' and public.is_admin());
create policy "marca: admin apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'marca' and public.is_admin());

-- Ordem do menu Configurações: lista de identificadores dos itens; null = ordem alfabética.
alter table public.profiles add column ordem_menu text[];

create function public.perfil_definir_ordem_menu(p_ordem text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ordem is not null and (
    cardinality(p_ordem) > 50
    or exists (select 1 from unnest(p_ordem) x where x is null or x !~ '^[a-z][a-z0-9-]{0,39}$')
  ) then
    raise exception 'Ordem de menu inválida';
  end if;
  update public.profiles set ordem_menu = p_ordem where id = (select auth.uid());
end;
$$;

revoke execute on function public.perfil_definir_ordem_menu(text[]) from public, anon;
grant execute on function public.perfil_definir_ordem_menu(text[]) to authenticated;
