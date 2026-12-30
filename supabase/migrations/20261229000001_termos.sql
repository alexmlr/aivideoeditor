-- Termos de uso e política de privacidade: o admin publica versões do texto, e cada pessoa aceita a versão em vigor.
-- A leitura é pública (dá para ler antes de ter conta). Uma versão publicada nunca é alterada: mudou o texto, sai outra.
create table public.legal_documentos (
  tipo text not null check (tipo in ('termos', 'privacidade')),
  versao int not null check (versao > 0),
  texto text not null check (char_length(texto) between 100 and 200000),
  publicado_em timestamptz not null default now(),
  publicado_por uuid references public.profiles (id) on delete set null,
  primary key (tipo, versao)
);

create table public.legal_aceites (
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  tipo text not null,
  versao int not null,
  aceito_em timestamptz not null default now(),
  primary key (usuario_id, tipo, versao),
  foreign key (tipo, versao) references public.legal_documentos (tipo, versao)
);

alter table public.legal_documentos enable row level security;
alter table public.legal_aceites enable row level security;
revoke all on public.legal_documentos, public.legal_aceites from anon, authenticated;
grant select (tipo, versao, texto, publicado_em) on public.legal_documentos to anon, authenticated;
grant select on public.legal_aceites to authenticated;

create policy "legal_documentos: qualquer um lê" on public.legal_documentos for select to anon, authenticated using (true);
create policy "legal_aceites: a própria pessoa e o admin leem" on public.legal_aceites for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.is_admin()));

create function public.legal_publicar(p_tipo text, p_texto text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_versao int;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if p_tipo is null or p_tipo not in ('termos', 'privacidade') then
    raise exception 'Documento desconhecido.';
  end if;
  if char_length(btrim(coalesce(p_texto, ''))) < 100 then
    raise exception 'O texto está curto demais para publicar.';
  end if;
  lock table public.legal_documentos in exclusive mode;
  select coalesce(max(versao), 0) + 1 into v_versao from public.legal_documentos where tipo = p_tipo;
  insert into public.legal_documentos (tipo, versao, texto, publicado_por) values (p_tipo, v_versao, btrim(p_texto), auth.uid());
  return v_versao;
end;
$$;

-- As versões em vigor que a pessoa ainda não aceitou.
create function public.legal_pendentes()
returns table (tipo text, versao int)
language sql
stable
security definer
set search_path = ''
as $$
  select d.tipo, d.versao
  from (select distinct on (tipo) tipo, versao from public.legal_documentos order by tipo, versao desc) d
  where auth.uid() is not null
    and not exists (select 1 from public.legal_aceites a where a.usuario_id = auth.uid() and a.tipo = d.tipo and a.versao = d.versao);
$$;

-- Aceita as versões que a pessoa viu na tela (vazio = aquele documento não estava na tela).
create function public.legal_aceitar(p_termos int, p_privacidade int)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.legal_aceites (usuario_id, tipo, versao)
  select auth.uid(), d.tipo, d.versao
  from public.legal_documentos d
  where auth.uid() is not null
    and ((d.tipo = 'termos' and d.versao = p_termos) or (d.tipo = 'privacidade' and d.versao = p_privacidade))
  on conflict do nothing;
$$;

revoke execute on function public.legal_publicar(text, text) from public, anon;
revoke execute on function public.legal_pendentes() from public, anon;
revoke execute on function public.legal_aceitar(int, int) from public, anon;
grant execute on function public.legal_publicar(text, text) to authenticated;
grant execute on function public.legal_pendentes() to authenticated;
grant execute on function public.legal_aceitar(int, int) to authenticated;
