-- Planos que a plataforma vende. Todas as funcionalidades estão em todos os planos: o que muda é a quantidade de
-- créditos por mês (e, no corporativo, as vagas). O que vale 1 crédito ainda vai ser definido.
-- Valores em centavos de real. Por enquanto só o admin lê; o cliente passa a ver os planos à venda quando existir a
-- tela de compra. Quando houver assinaturas, elas guardam o preço contratado, para uma edição aqui não mudar quem já paga.

create table public.planos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  descricao text check (char_length(descricao) <= 160),
  tipo public.organizacao_tipo not null,
  preco_mensal int not null check (preco_mensal between 0 and 100000000),
  -- Total cobrado por ano; vazio = o plano não tem opção anual.
  preco_anual int check (preco_anual between 0 and 1000000000),
  -- Por mês, para a organização inteira. Expiram na virada do mês.
  creditos int not null check (creditos between 1 and 100000000),
  -- Somados uma vez, na primeira compra. Não expiram.
  bonus_creditos int not null default 0 check (bonus_creditos between 0 and 100000000),
  -- Total de usuários, com o gestor.
  vagas int not null default 1 check (vagas between 1 and 10000),
  -- Preço por mês de cada usuário além das vagas; vazio = não vende usuário extra.
  preco_vaga_extra int check (preco_vaga_extra between 0 and 100000000),
  -- Falso = rascunho ou retirado de venda.
  a_venda boolean not null default false,
  created_at timestamptz not null default now(),
  constraint planos_individual_uma_vaga check (tipo = 'corporativo' or (vagas = 1 and preco_vaga_extra is null))
);

create unique index planos_nome_tipo_idx on public.planos (tipo, lower(btrim(nome)));

alter table public.planos enable row level security;
revoke all on public.planos from anon, authenticated;
grant select, insert, update, delete on public.planos to authenticated;
grant select, insert, update, delete on public.planos to service_role;

create policy "planos: só admin"
  on public.planos for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
