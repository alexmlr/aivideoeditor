-- Analytics: uso e custo de IA por organização no período, para a aba Clientes e para a margem. A receita vem do
-- histórico de assinaturas (assinatura_eventos), que a tela lê direto. Só leitura; não cria nem altera tabelas.
-- "Ativo" = usou a IA pelo menos uma vez no período. Dias no horário de Brasília, de p_de a p_ate (inclusive).
create function public.analytics_clientes(p_de date, p_ate date)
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
  return jsonb_build_object(
    'ativos', (select count(distinct usuario_id) from public.consumo_ia where criado_em >= v_ini and criado_em < v_fim),
    'ativos_anterior', (select count(distinct usuario_id) from public.consumo_ia where criado_em >= v_ant and criado_em < v_ini),
    'contas', (select count(*) from public.profiles where ativo),
    'clientes', (
      select coalesce(jsonb_agg(x), '[]')
      from (
        select o.id, o.tipo,
          coalesce(o.nome, (
            select coalesce(p.nome, p.email) from public.organizacao_membros m join public.profiles p on p.id = m.usuario_id
            where m.organizacao_id = o.id and m.papel = 'gestor'
          )) as nome,
          (select count(*) from public.organizacao_membros m where m.organizacao_id = o.id) as membros,
          coalesce(c.custo, 0) as custo,
          coalesce(c.videos, 0) as videos,
          coalesce(c.ativos, 0) as ativos,
          (select max(u.criado_em) from public.consumo_ia u where u.organizacao_id = o.id) as ultimo_uso
        from public.organizacoes o
        left join (
          select organizacao_id, sum(custo_usd) as custo, count(distinct projeto) as videos, count(distinct usuario_id) as ativos
          from public.consumo_ia
          where criado_em >= v_ini and criado_em < v_fim
          group by organizacao_id
        ) c on c.organizacao_id = o.id
      ) x
    )
  );
end;
$$;

revoke execute on function public.analytics_clientes(date, date) from public, anon;
grant execute on function public.analytics_clientes(date, date) to authenticated;
