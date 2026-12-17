-- Assinaturas: qual plano cada organização tem, e o histórico de mudanças que alimenta o Analytics (receita
-- recorrente, vendas por plano, cancelamentos e retenção). Por enquanto quem atribui é o admin; quando houver
-- pagamento online, o servidor passa a gravar pelas mesmas tabelas.
-- A assinatura copia o que foi contratado (preço, créditos): editar o plano depois não muda quem já assina.

create table public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes (id) on delete cascade,
  -- sem "cascade": plano com assinatura, mesmo cancelada, não pode ser excluído, só tirado de venda
  plano_id uuid not null references public.planos (id),
  ciclo text not null check (ciclo in ('mensal', 'anual')),
  -- Centavos por ciclo, com os usuários extras. Zero = cortesia (não conta como receita).
  preco int not null check (preco between 0 and 1000000000),
  -- Receita mensal equivalente: o anual conta 1/12 por mês.
  mrr int not null generated always as (case when ciclo = 'anual' then round(preco / 12.0)::int else preco end) stored,
  -- Por mês, para a organização inteira.
  creditos int not null check (creditos >= 0),
  usuarios int not null check (usuarios between 1 and 10000),
  inicio timestamptz not null default now(),
  -- Vazio = ativa.
  fim timestamptz,
  constraint assinaturas_fim_depois_do_inicio check (fim >= inicio)
);

create unique index assinaturas_uma_ativa_idx on public.assinaturas (organizacao_id) where fim is null;
create index assinaturas_organizacao_idx on public.assinaturas (organizacao_id);
create index assinaturas_plano_idx on public.assinaturas (plano_id);

-- Histórico, só de acréscimo. Sem chave estrangeira e com o nome do plano copiado, para continuar valendo depois
-- que a organização ou o plano deixam de existir. A soma de (mrr_depois - mrr_antes) até uma data é o MRR naquela data.
create table public.assinatura_eventos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  organizacao_id uuid not null,
  organizacao_tipo public.organizacao_tipo not null,
  assinatura_id uuid not null,
  -- nova: primeira assinatura; retorno: voltou depois de cancelar; expansao/contracao: passou a pagar mais/menos;
  -- troca: mudou de plano, ciclo ou usuários pagando o mesmo
  tipo text not null check (tipo in ('nova', 'retorno', 'expansao', 'contracao', 'troca', 'cancelamento')),
  plano_antes uuid,
  plano_antes_nome text,
  plano_depois uuid,
  plano_depois_nome text,
  ciclo_antes text,
  ciclo_depois text,
  mrr_antes int not null,
  mrr_depois int not null,
  motivo text check (char_length(motivo) <= 200),
  -- Quem fez a mudança; vazio quando foi o sistema.
  autor_id uuid
);

create index assinatura_eventos_criado_em_idx on public.assinatura_eventos (criado_em);
create index assinatura_eventos_organizacao_idx on public.assinatura_eventos (organizacao_id, criado_em);

alter table public.assinaturas enable row level security;
alter table public.assinatura_eventos enable row level security;
revoke all on public.assinaturas, public.assinatura_eventos from anon, authenticated;
grant select on public.assinaturas, public.assinatura_eventos to authenticated;
grant select, insert, update on public.assinaturas to service_role;
grant select, insert on public.assinatura_eventos to service_role;

create policy "assinaturas: só admin lê"
  on public.assinaturas for select to authenticated
  using ((select public.is_admin()));
create policy "assinatura_eventos: só admin lê"
  on public.assinatura_eventos for select to authenticated
  using ((select public.is_admin()));

-- Todo evento nasce aqui, de qualquer gravação em assinaturas: o histórico não depende de quem gravou lembrar dele.
-- O motivo do cancelamento vem por app.motivo, válido só na transação.
create function public.assinatura_registrar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo text;
  v_antes int := 0;
  v_depois int := new.mrr;
  v_plano_antes uuid;
  v_ciclo_antes text;
begin
  if tg_op = 'INSERT' then
    v_tipo := case when exists (
      select 1 from public.assinaturas where organizacao_id = new.organizacao_id and id <> new.id
    ) then 'retorno' else 'nova' end;
  else
    if old.fim is not null then
      raise exception 'Assinatura encerrada não muda.';
    end if;
    v_antes := old.mrr;
    v_plano_antes := old.plano_id;
    v_ciclo_antes := old.ciclo;
    if new.fim is not null then
      v_tipo := 'cancelamento';
      v_depois := 0;
    elsif new.mrr > old.mrr then
      v_tipo := 'expansao';
    elsif new.mrr < old.mrr then
      v_tipo := 'contracao';
    elsif (new.plano_id, new.ciclo, new.usuarios, new.preco) is distinct from (old.plano_id, old.ciclo, old.usuarios, old.preco) then
      v_tipo := 'troca';
    else
      return new;
    end if;
  end if;
  insert into public.assinatura_eventos (
    organizacao_id, organizacao_tipo, assinatura_id, tipo, plano_antes, plano_antes_nome, plano_depois, plano_depois_nome,
    ciclo_antes, ciclo_depois, mrr_antes, mrr_depois, motivo, autor_id
  )
  select o.id, o.tipo, new.id, v_tipo,
    v_plano_antes, (select nome from public.planos where id = v_plano_antes),
    case when v_tipo <> 'cancelamento' then new.plano_id end,
    case when v_tipo <> 'cancelamento' then (select nome from public.planos where id = new.plano_id) end,
    v_ciclo_antes, case when v_tipo <> 'cancelamento' then new.ciclo end,
    v_antes, v_depois,
    case when v_tipo = 'cancelamento' then nullif(current_setting('app.motivo', true), '') end,
    (select auth.uid())
  from public.organizacoes o where o.id = new.organizacao_id;
  return new;
end;
$$;

create trigger assinaturas_registrar
  after insert or update on public.assinaturas
  for each row execute function public.assinatura_registrar();

-- Uso interno: encerra a assinatura ativa, se houver.
create function public.assinatura_encerrar(p_organizacao uuid, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_achou boolean;
begin
  perform set_config('app.motivo', coalesce(left(btrim(p_motivo), 200), ''), true);
  update public.assinaturas set fim = now() where organizacao_id = p_organizacao and fim is null;
  v_achou := found;
  perform set_config('app.motivo', '', true);
  return v_achou;
end;
$$;

-- Organização excluída: registra o cancelamento antes de a assinatura sumir com ela.
create function public.organizacao_excluida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assinatura_encerrar(old.id, 'Organização excluída');
  return old;
end;
$$;

create trigger organizacoes_encerrar_assinatura
  before delete on public.organizacoes
  for each row execute function public.organizacao_excluida();

-- Conta excluída: a organização individual fica sem ninguém, então a assinatura dela termina.
create function public.membro_excluido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.organizacoes where id = old.organizacao_id and tipo = 'individual') then
    perform public.assinatura_encerrar(old.organizacao_id, 'Conta excluída');
  end if;
  return old;
end;
$$;

create trigger organizacao_membros_encerrar_assinatura
  after delete on public.organizacao_membros
  for each row execute function public.membro_excluido();

-- Atribui um plano ou muda a assinatura atual. Nas empresas, as vagas passam a ser as da assinatura.
create function public.admin_assinatura_salvar(p_organizacao uuid, p_plano uuid, p_ciclo text, p_usuarios int, p_preco int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes;
  v_plano public.planos;
  v_atual public.assinaturas;
  v_usuarios int;
  v_total int;
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  select * into v_org from public.organizacoes where id = p_organizacao for update;
  if not found then
    raise exception 'Organização não encontrada.';
  end if;
  select * into v_plano from public.planos where id = p_plano;
  if not found then
    raise exception 'Plano não encontrado.';
  end if;
  if v_plano.tipo <> v_org.tipo then
    raise exception 'Este plano não é para esse tipo de organização.';
  end if;
  if p_ciclo is null or p_ciclo not in ('mensal', 'anual') then
    raise exception 'Escolha mensal ou anual.';
  end if;
  if p_preco is null or p_preco < 0 then
    raise exception 'Informe o valor cobrado.';
  end if;
  v_usuarios := case when v_org.tipo = 'individual' then 1 else p_usuarios end;
  if v_usuarios is null or v_usuarios < 1 then
    raise exception 'Informe o número de usuários.';
  end if;
  select count(*) into v_total from public.organizacao_membros where organizacao_id = p_organizacao;
  if v_usuarios < v_total then
    raise exception 'A empresa já tem % usuários: a assinatura não pode ter menos que isso.', v_total;
  end if;

  select * into v_atual from public.assinaturas where organizacao_id = p_organizacao and fim is null;
  if not found then
    insert into public.assinaturas (organizacao_id, plano_id, ciclo, preco, creditos, usuarios)
    values (p_organizacao, p_plano, p_ciclo, p_preco, v_plano.creditos, v_usuarios);
  elsif (v_atual.plano_id, v_atual.ciclo, v_atual.preco, v_atual.usuarios) = (p_plano, p_ciclo, p_preco, v_usuarios) then
    raise exception 'Nada mudou na assinatura.';
  else
    update public.assinaturas
    set plano_id = p_plano, ciclo = p_ciclo, preco = p_preco, usuarios = v_usuarios,
      -- no mesmo plano, continuam os créditos contratados
      creditos = case when v_atual.plano_id = p_plano then v_atual.creditos else v_plano.creditos end
    where id = v_atual.id;
  end if;
  update public.organizacoes set vagas = v_usuarios where id = p_organizacao and vagas <> v_usuarios;
end;
$$;

create function public.admin_assinatura_cancelar(p_organizacao uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  if not public.assinatura_encerrar(p_organizacao, p_motivo) then
    raise exception 'Esta organização não tem assinatura ativa.';
  end if;
end;
$$;

revoke execute on function public.assinatura_registrar() from public, anon, authenticated;
revoke execute on function public.assinatura_encerrar(uuid, text) from public, anon, authenticated;
revoke execute on function public.organizacao_excluida() from public, anon, authenticated;
revoke execute on function public.membro_excluido() from public, anon, authenticated;
revoke execute on function public.admin_assinatura_salvar(uuid, uuid, text, int, int) from public, anon;
revoke execute on function public.admin_assinatura_cancelar(uuid, text) from public, anon;
grant execute on function public.admin_assinatura_salvar(uuid, uuid, text, int, int) to authenticated;
grant execute on function public.admin_assinatura_cancelar(uuid, text) to authenticated;
