-- Miniatura do vídeo com IA (Exportação do editor): a chave do Higgsfield no Vault, como as outras ("api_higgsfield",
-- no formato ID:SEGREDO do console do Higgsfield), e a etapa "miniatura" no consumo da IA (Edge Function miniatura).

create or replace function public.chaves_servicos()
returns text[]
language sql
immutable
as $$ select array['elevenlabs', 'anthropic', 'pixabay', 'youtube', 'higgsfield'] $$;

alter table public.consumo_ia drop constraint consumo_ia_etapa_check;
alter table public.consumo_ia add constraint consumo_ia_etapa_check
  check (etapa in ('transcricao', 'decupagem', 'insert', 'motion', 'audio', 'miniatura'));
