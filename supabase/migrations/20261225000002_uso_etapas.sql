-- Registro de uso do app: até que etapa do editor cada pessoa chega em cada vídeo (projeto).
-- Uma linha por pessoa, projeto e etapa, na primeira vez que chega lá; nunca o conteúdo do vídeo, só o nome do arquivo.
-- O navegador grava pela função registrar_etapa (a pessoa não escolhe usuário nem organização). Só o admin lê.

create table public.uso_etapas (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  -- "set null": o histórico continua depois que a conta ou a empresa é excluída
  usuario_id uuid references public.profiles (id) on delete set null,
  organizacao_id uuid references public.organizacoes (id) on delete set null,
  projeto uuid not null,
  projeto_nome text check (char_length(projeto_nome) <= 200),
  -- video: enviou o vídeo · transcricao: transcrição pronta · decupagem: cortes conferidos · audio: tratamento de
  -- áudio feito (opcional) · midias: mídias e motions conferidos · xml / mp4: exportou
  etapa text not null check (etapa in ('video', 'transcricao', 'decupagem', 'audio', 'midias', 'xml', 'mp4')),
  unique (usuario_id, projeto, etapa)
);

create index uso_etapas_criado_em_idx on public.uso_etapas (criado_em);
create index uso_etapas_organizacao_idx on public.uso_etapas (organizacao_id, criado_em);

alter table public.uso_etapas enable row level security;
revoke all on public.uso_etapas from anon, authenticated;
grant select on public.uso_etapas to authenticated;
grant select, insert on public.uso_etapas to service_role;

create policy "uso_etapas: só admin lê"
  on public.uso_etapas for select to authenticated
  using ((select public.is_admin()));

-- Grava que quem chamou chegou a uma etapa (repetida, não faz nada).
create function public.registrar_etapa(p_projeto uuid, p_projeto_nome text, p_etapa text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
begin
  if v_usuario is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  if p_etapa not in ('video', 'transcricao', 'decupagem', 'audio', 'midias', 'xml', 'mp4') then
    raise exception 'Etapa desconhecida.' using errcode = '22023';
  end if;
  insert into public.uso_etapas (usuario_id, organizacao_id, projeto, projeto_nome, etapa)
  values (v_usuario, public.organizacao_do_consumo(v_usuario), p_projeto, nullif(left(coalesce(p_projeto_nome, ''), 200), ''), p_etapa)
  on conflict (usuario_id, projeto, etapa) do nothing;
end;
$$;

revoke execute on function public.registrar_etapa(uuid, text, text) from public, anon;
grant execute on function public.registrar_etapa(uuid, text, text) to authenticated;
