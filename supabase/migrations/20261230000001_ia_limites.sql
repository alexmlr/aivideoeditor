-- Antes de cada chamada paga à IA, o servidor faz um "pedido" (ia_pedir): confere o limite de pedidos da conta e
-- reserva os créditos estimados. Pedidos ao mesmo tempo não usam o mesmo saldo. Terminada a chamada, o consumo é
-- cobrado como sempre (consumo_ia) e a reserva é liberada (ia_concluir). O administrador não passa por aqui.

-- 1) Limites por conta (uma linha só, editada pelo admin)
create table public.ia_limites_config (
  id boolean primary key default true check (id),
  por_minuto int not null default 30 check (por_minuto between 1 and 10000),
  por_dia int not null default 600 check (por_dia between 1 and 1000000),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
insert into public.ia_limites_config default values;

alter table public.ia_limites_config enable row level security;
revoke all on public.ia_limites_config from anon, authenticated;
grant select, update (por_minuto, por_dia) on public.ia_limites_config to authenticated;
grant select, update on public.ia_limites_config to service_role;
create policy "ia_limites_config: só admin lê" on public.ia_limites_config for select to authenticated
  using ((select public.is_admin()));
create policy "ia_limites_config: só admin muda" on public.ia_limites_config for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create trigger ia_limites_config_carimbo before update on public.ia_limites_config
  for each row execute function public.cobranca_config_carimbo();

-- 2) Custo estimado de um pedido, em dólares, para a reserva (quando a função não sabe o valor exato).
-- Valores de um pedido comum (contas de src/editor/estimativaIA.ts); dá para ajustar direto na tabela.
create table public.ia_custos (
  funcao text primary key,
  usd numeric(10, 4) not null check (usd >= 0)
);
insert into public.ia_custos (funcao, usd) values
  ('ajustar-audio', 0.025), ('decupar', 0.07), ('editar-video', 0.08), ('gerar-imagem', 0.10), ('gerar-som', 0.08),
  ('ideias-abertura', 0.03), ('inserir-ia', 0.08), ('inserts', 0.005), ('motion', 0.07), ('motion-kit', 0.12),
  ('planejar-midias', 0.05), ('regravar-palavra', 0.03), ('textos-ia', 0.04), ('transcricao-token', 0.033);

alter table public.ia_custos enable row level security;
revoke all on public.ia_custos from anon, authenticated;
grant select, insert, update on public.ia_custos to service_role;

-- 3) Os pedidos (servem para contar o limite e para segurar a reserva)
create table public.ia_pedidos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  organizacao_id uuid,
  funcao text not null,
  reserva numeric(14, 2) not null default 0,
  criado_em timestamptz not null default now(),
  encerrado_em timestamptz
);
create index ia_pedidos_usuario_idx on public.ia_pedidos (usuario_id, criado_em);
create index ia_pedidos_abertos_idx on public.ia_pedidos (organizacao_id) where encerrado_em is null;
alter table public.ia_pedidos enable row level security;
revoke all on public.ia_pedidos from anon, authenticated;

-- p_custo_usd nulo = usa o valor de ia_custos. Devolve {ok, id} ou {ok:false, motivo: 'minuto'|'dia'|'saldo', ...}.
create function public.ia_pedir(p_usuario uuid, p_funcao text, p_custo_usd numeric default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lim public.ia_limites_config;
  v_org uuid := public.organizacao_do_consumo(p_usuario);
  v_precisa numeric;
  v_saldo numeric := 0;
  v_reservado numeric := 0;
  v_id bigint;
begin
  -- um pedido por vez na mesma conta e na mesma organização (sempre nesta ordem)
  perform pg_advisory_xact_lock(hashtextextended('ia_usuario:' || p_usuario::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('ia_org:' || coalesce(v_org, p_usuario)::text, 0));

  delete from public.ia_pedidos where usuario_id = p_usuario and criado_em < now() - interval '2 days';

  select * into v_lim from public.ia_limites_config;
  if (select count(*) from public.ia_pedidos where usuario_id = p_usuario and criado_em > now() - interval '1 minute') >= v_lim.por_minuto then
    return jsonb_build_object('ok', false, 'motivo', 'minuto');
  end if;
  if (select count(*) from public.ia_pedidos where usuario_id = p_usuario and criado_em > now() - interval '1 day') >= v_lim.por_dia then
    return jsonb_build_object('ok', false, 'motivo', 'dia');
  end if;

  v_precisa := round(greatest(coalesce(p_custo_usd, (select usd from public.ia_custos where funcao = p_funcao), 0), 0)
                     * public.creditos_por_dolar(), 2);
  if v_org is not null then
    perform public.creditos_processar(v_org);
    select coalesce(sum(restante), 0) into v_saldo from public.creditos_lotes
    where organizacao_id = v_org and restante > 0 and inicio <= now() and (expira_em is null or expira_em > now());
    -- reserva esquecida (função que caiu) vence sozinha
    select coalesce(sum(reserva), 0) into v_reservado from public.ia_pedidos
    where organizacao_id = v_org and encerrado_em is null and criado_em > now() - interval '10 minutes';
  end if;
  if v_saldo - v_reservado <= 0 or v_saldo - v_reservado < v_precisa then
    return jsonb_build_object('ok', false, 'motivo', 'saldo', 'saldo', greatest(v_saldo - v_reservado, 0), 'precisa', v_precisa);
  end if;

  insert into public.ia_pedidos (usuario_id, organizacao_id, funcao, reserva)
  values (p_usuario, v_org, left(p_funcao, 60), v_precisa)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create function public.ia_concluir(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ia_pedidos set encerrado_em = now() where id = p_id and encerrado_em is null;
$$;

revoke execute on function public.ia_pedir(uuid, text, numeric) from public, anon, authenticated;
revoke execute on function public.ia_concluir(bigint) from public, anon, authenticated;
grant execute on function public.ia_pedir(uuid, text, numeric) to service_role;
grant execute on function public.ia_concluir(bigint) to service_role;
