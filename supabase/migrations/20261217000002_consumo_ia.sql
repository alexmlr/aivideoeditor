-- Registro de consumo de IA: uma linha por chamada, com o custo em dólar. Só números e o nome do arquivo do vídeo;
-- nunca a transcrição nem o conteúdo. É a base do Analytics e, na etapa 4, dos créditos.
-- As Edge Functions gravam (service_role); a transcrição, que vai direto do navegador para a ElevenLabs, é
-- registrada por consumo_transcricao depois de concluída.

create table public.consumo_ia (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  -- "set null": o histórico de custo continua depois que a conta ou a empresa é excluída
  usuario_id uuid references public.profiles (id) on delete set null,
  organizacao_id uuid references public.organizacoes (id) on delete set null,
  projeto uuid,
  projeto_nome text check (char_length(projeto_nome) <= 200),
  etapa text not null check (etapa in ('transcricao', 'decupagem', 'insert', 'motion')),
  modelo text,
  tokens_entrada int check (tokens_entrada >= 0),
  tokens_saida int check (tokens_saida >= 0),
  segundos numeric(10, 2) check (segundos >= 0),
  custo_usd numeric(12, 6) not null check (custo_usd >= 0),
  -- falso quando a chamada falhou ou foi interrompida depois de já ter gerado custo
  ok boolean not null default true
);

create index consumo_ia_criado_em_idx on public.consumo_ia (criado_em);
create index consumo_ia_usuario_idx on public.consumo_ia (usuario_id, criado_em);
create index consumo_ia_organizacao_idx on public.consumo_ia (organizacao_id, criado_em);

alter table public.consumo_ia enable row level security;
revoke all on public.consumo_ia from anon, authenticated;
grant select on public.consumo_ia to authenticated;
grant select, insert on public.consumo_ia to service_role;

create policy "consumo_ia: só admin lê"
  on public.consumo_ia for select to authenticated
  using ((select public.is_admin()));

-- Organização do consumo, enquanto o projeto não diz a que organização pertence: a empresa, se a pessoa está em
-- uma só; senão, a individual. Rever quando os projetos salvos tiverem organização.
create function public.organizacao_do_consumo(p_usuario uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  with minhas as (
    select o.id, o.tipo, m.created_at, count(*) filter (where o.tipo = 'corporativo') over () as empresas
    from public.organizacao_membros m join public.organizacoes o on o.id = m.organizacao_id
    where m.usuario_id = p_usuario
  )
  select id from minhas
  order by case when empresas = 1 and tipo = 'corporativo' then 0 when tipo = 'individual' then 1 else 2 end, created_at
  limit 1;
$$;

-- Preenche a organização em qualquer gravação.
create function public.consumo_ia_organizacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organizacao_id is null and new.usuario_id is not null then
    new.organizacao_id := public.organizacao_do_consumo(new.usuario_id);
  end if;
  return new;
end;
$$;

create trigger consumo_ia_organizacao
  before insert on public.consumo_ia
  for each row execute function public.consumo_ia_organizacao();

-- ElevenLabs Scribe: US$ 0,20 por hora de áudio (mesmo valor de src/editor/estimativaIA.ts).
create function public.consumo_transcricao(p_projeto uuid, p_projeto_nome text, p_segundos numeric, p_modelo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = (select auth.uid()) and ativo) then
    raise exception 'Sua conta não está liberada.' using errcode = '42501';
  end if;
  if p_segundos is null or p_segundos <= 0 or p_segundos > 86400 then
    raise exception 'Duração inválida.';
  end if;
  insert into public.consumo_ia (usuario_id, projeto, projeto_nome, etapa, modelo, segundos, custo_usd)
  values ((select auth.uid()), p_projeto, left(p_projeto_nome, 200), 'transcricao', left(p_modelo, 60), p_segundos, p_segundos / 3600 * 0.20);
end;
$$;

-- Tudo o que a tela Analytics mostra, numa chamada. Dias no horário de Brasília, de p_de a p_ate (inclusive);
-- "anterior" é o custo do período de mesmo tamanho logo antes.
create function public.analytics_ia(p_de date, p_ate date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini timestamptz := p_de::timestamp at time zone 'America/Sao_Paulo';
  v_fim timestamptz := (p_ate + 1)::timestamp at time zone 'America/Sao_Paulo';
  v_ant timestamptz := (p_de - (p_ate - p_de + 1))::timestamp at time zone 'America/Sao_Paulo';
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 731 then
    raise exception 'Período inválido.';
  end if;
  return (
    with c as (
      select * from public.consumo_ia where criado_em >= v_ini and criado_em < v_fim
    )
    select jsonb_build_object(
      'total', (select coalesce(sum(custo_usd), 0) from c),
      'anterior', (select coalesce(sum(custo_usd), 0) from public.consumo_ia where criado_em >= v_ant and criado_em < v_ini),
      'chamadas', (select count(*) from c),
      'falhas', (select count(*) from c where not ok),
      'videos', (select count(distinct projeto) from c),
      'total_videos', (select coalesce(sum(custo_usd), 0) from c where projeto is not null),
      'segundos', (select coalesce(sum(segundos), 0) from c),
      'desde', (select min(criado_em) from public.consumo_ia),
      'dias', (
        select coalesce(jsonb_agg(d order by d.dia, d.etapa), '[]')
        from (
          select (criado_em at time zone 'America/Sao_Paulo')::date as dia, etapa, sum(custo_usd) as custo
          from c group by 1, 2
        ) d
      ),
      'etapas', (
        select coalesce(jsonb_agg(e order by e.custo desc), '[]')
        from (select etapa, sum(custo_usd) as custo, count(*) as chamadas from c group by etapa) e
      ),
      'usuarios', (
        select coalesce(jsonb_agg(u order by u.custo desc), '[]')
        from (
          select c.usuario_id as id, p.nome, p.email, p.avatar, sum(c.custo_usd) as custo, count(distinct c.projeto) as videos
          from c left join public.profiles p on p.id = c.usuario_id
          group by c.usuario_id, p.nome, p.email, p.avatar order by sum(c.custo_usd) desc limit 10
        ) u
      ),
      'organizacoes', (
        select coalesce(jsonb_agg(g order by g.custo desc), '[]')
        from (
          select x.id, x.tipo,
            coalesce(x.nome, (
              select coalesce(p.nome, p.email) from public.organizacao_membros m join public.profiles p on p.id = m.usuario_id
              where m.organizacao_id = x.id and m.papel = 'gestor'
            )) as nome,
            x.custo, x.videos, x.usuarios
          from (
            select c.organizacao_id as id, o.tipo, o.nome, sum(c.custo_usd) as custo,
              count(distinct c.projeto) as videos, count(distinct c.usuario_id) as usuarios
            from c left join public.organizacoes o on o.id = c.organizacao_id
            group by c.organizacao_id, o.tipo, o.nome order by sum(c.custo_usd) desc limit 10
          ) x
        ) g
      ),
      'maiores_videos', (
        select coalesce(jsonb_agg(v order by v.custo desc), '[]')
        from (
          select c.projeto as id, max(c.projeto_nome) as nome, max(coalesce(p.nome, p.email)) as usuario,
            sum(c.custo_usd) as custo, max(c.criado_em) as ultimo
          from c left join public.profiles p on p.id = c.usuario_id
          where c.projeto is not null
          group by c.projeto order by sum(c.custo_usd) desc limit 10
        ) v
      )
    )
  );
end;
$$;

revoke execute on function public.organizacao_do_consumo(uuid) from public, anon, authenticated;
revoke execute on function public.consumo_ia_organizacao() from public, anon, authenticated;
revoke execute on function public.consumo_transcricao(uuid, text, numeric, text) from public, anon;
revoke execute on function public.analytics_ia(date, date) from public, anon;
grant execute on function public.consumo_transcricao(uuid, text, numeric, text) to authenticated;
grant execute on function public.analytics_ia(date, date) to authenticated;
