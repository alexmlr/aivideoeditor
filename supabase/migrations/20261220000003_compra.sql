-- Tela de planos e compra (Assinatura): o cliente vê os planos à venda e a assinatura da própria organização.
-- A tabela planos continua só do admin; estas funções devolvem apenas o que o cliente pode ver.
-- O pagamento ainda não existe: quando o gateway for escolhido, ele ativa a assinatura pelo servidor.

-- Planos à venda, sem os campos internos. Mais tarde pode ser liberada para visitantes (página de preços do site).
create function public.planos_a_venda()
returns table (
  id uuid, nome text, descricao text, tipo public.organizacao_tipo,
  preco_mensal int, preco_anual int, creditos int, bonus_creditos int, vagas int, preco_vaga_extra int
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nome, p.descricao, p.tipo, p.preco_mensal, p.preco_anual, p.creditos, p.bonus_creditos, p.vagas,
         p.preco_vaga_extra
  from public.planos p
  where p.a_venda
  order by p.tipo, p.preco_mensal, p.nome;
$$;

-- As organizações do usuário, com o papel dele, a assinatura ativa e se ainda tem direito ao bônus de primeira compra.
create function public.minhas_assinaturas()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id,
    'nome', o.nome,
    'tipo', o.tipo,
    'papel', m.papel,
    'usuarios', (select count(*) from public.organizacao_membros x where x.organizacao_id = o.id),
    'tem_bonus', not exists (select 1 from public.creditos_lotes l where l.organizacao_id = o.id and l.origem = 'bonus'),
    'assinatura', (
      select jsonb_build_object('plano_id', a.plano_id, 'plano', p.nome, 'ciclo', a.ciclo, 'preco', a.preco,
                                'creditos', a.creditos, 'usuarios', a.usuarios, 'inicio', a.inicio)
      from public.assinaturas a join public.planos p on p.id = a.plano_id
      where a.organizacao_id = o.id and a.fim is null
    )
  ) order by o.tipo desc, o.nome), '[]'::jsonb)
  from public.organizacao_membros m
  join public.organizacoes o on o.id = m.organizacao_id
  where m.usuario_id = (select auth.uid());
$$;

revoke execute on function public.planos_a_venda() from public, anon;
revoke execute on function public.minhas_assinaturas() from public, anon;
grant execute on function public.planos_a_venda() to authenticated;
grant execute on function public.minhas_assinaturas() to authenticated;
