-- Gateways de pagamento conectados pela tela "Chaves das APIs". A chave e o segredo do webhook ficam criptografados no
-- Vault (nomes "gw_<gateway>_chave" e "gw_<gateway>_segredo"); só o servidor lê. O admin vê a situação.

create table public.gateways (
  gateway text primary key check (gateway in ('asaas', 'stripe')),
  ambiente text not null check (ambiente in ('teste', 'producao')),
  -- nome ou e-mail da conta no gateway, para o admin conferir qual está ligada
  conta text check (char_length(conta) <= 200),
  chave_final text not null check (char_length(chave_final) <= 10),
  webhook_id text check (char_length(webhook_id) <= 100),
  conectado_em timestamptz not null default now(),
  conectado_por uuid references public.profiles (id) on delete set null
);

alter table public.gateways enable row level security;
create policy gateways_admin_le on public.gateways for select to authenticated using (public.is_admin());
grant select on public.gateways to authenticated;
grant select, insert, update, delete on public.gateways to service_role;

create function public.gateways_status()
returns table (gateway text, ambiente text, conta text, chave_final text, conectado_em timestamptz,
               ultimo_aviso timestamptz, ultimo_erro boolean, assinaturas int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Somente administradores.' using errcode = '42501';
  end if;
  return query
    select g.gateway, g.ambiente, g.conta, g.chave_final, g.conectado_em,
           u.recebido_em, coalesce(u.resultado = 'erro', false),
           (select count(*)::int from public.assinaturas a where a.gateway = g.gateway and a.fim is null)
    from public.gateways g
    left join lateral (
      select e.recebido_em, e.resultado from public.gateway_eventos e
      where e.gateway = g.gateway and e.recebido_em >= g.conectado_em
      order by e.recebido_em desc limit 1
    ) u on true;
end;
$$;

create function public.gateway_credenciais(p_gateway text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'chave', (select decrypted_secret from vault.decrypted_secrets where name = 'gw_' || g.gateway || '_chave'),
    'segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'gw_' || g.gateway || '_segredo'),
    'ambiente', g.ambiente,
    'webhook_id', g.webhook_id)
  from public.gateways g
  where g.gateway = p_gateway;
$$;

create function public.gateway_gravar(
  p_gateway text, p_ambiente text, p_chave text, p_segredo text, p_conta text, p_webhook_id text, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text;
  v_valor text;
  v_id uuid;
begin
  if p_gateway not in ('asaas', 'stripe') then
    raise exception 'Gateway desconhecido: %', p_gateway;
  end if;
  -- o cadastro do cliente vale só para uma conta e um ambiente: trocando, ele é refeito na próxima cobrança
  if not exists (select 1 from public.gateways g
                 where g.gateway = p_gateway and g.ambiente = p_ambiente and g.conta is not distinct from p_conta) then
    delete from public.pagamento_clientes c where c.gateway = p_gateway;
  end if;

  for v_nome, v_valor in
    values ('gw_' || p_gateway || '_chave', p_chave), ('gw_' || p_gateway || '_segredo', p_segredo)
  loop
    select id into v_id from vault.secrets where name = v_nome;
    if v_id is null then
      perform vault.create_secret(v_valor, v_nome);
    else
      perform vault.update_secret(v_id, v_valor, v_nome);
    end if;
  end loop;

  insert into public.gateways (gateway, ambiente, conta, chave_final, webhook_id, conectado_em, conectado_por)
  values (p_gateway, p_ambiente, p_conta, '…' || right(p_chave, 4), p_webhook_id, now(), p_usuario)
  on conflict (gateway) do update
    set ambiente = excluded.ambiente, conta = excluded.conta, chave_final = excluded.chave_final,
        webhook_id = excluded.webhook_id, conectado_em = excluded.conectado_em, conectado_por = excluded.conectado_por;
end;
$$;

create function public.gateway_remover(p_gateway text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from vault.secrets where name in ('gw_' || p_gateway || '_chave', 'gw_' || p_gateway || '_segredo');
  delete from public.gateways g where g.gateway = p_gateway;
end;
$$;

revoke execute on function public.gateways_status() from public, anon;
grant execute on function public.gateways_status() to authenticated;
revoke execute on function public.gateway_credenciais(text) from public, anon, authenticated;
revoke execute on function public.gateway_gravar(text, text, text, text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.gateway_remover(text) from public, anon, authenticated;
grant execute on function public.gateway_credenciais(text) to service_role;
grant execute on function public.gateway_gravar(text, text, text, text, text, text, uuid) to service_role;
grant execute on function public.gateway_remover(text) to service_role;
