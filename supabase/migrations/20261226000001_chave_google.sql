-- Chave do Google (Gemini API) no Vault, como as outras ("api_google"): as imagens do Nano Banana 3, pela Edge Function
-- gerar-imagem. Repete o search_path vazio da função, que o "create or replace" da migration do Higgsfield tinha tirado.
create or replace function public.chaves_servicos()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['elevenlabs', 'anthropic', 'pixabay', 'youtube', 'higgsfield', 'google'] $$;
