# Claude Cowork — instruções para o Claude

> **Backup completo do alinhamento com o usuário: `ALINHAMENTO_Claude.md` (nesta pasta).** Leia no início de uma conversa nova
> e mantenha-o atualizado sempre que uma regra do padrão mudar.

## Padrão Podcast CT
Quando o usuário pedir algo no **"Padrão Podcast CT"** (ou "padrão podcast CT", "padrão CT"), leia primeiro
`Podcasts_CT/_automacao/README.md` e use a automação `Podcasts_CT/_automacao/gerar_sequencia.ps1`.

Resumo do padrão:
- Estilo 2 (TRILHA 2 — Soft Mirror of Water)
- Voz normalizada em −18 LUFS **+1 dB** (`-GanhoExtraVoz 1`, padrão do script)
- Vinheta de abertura entre a abertura falada e o conteúdo; trilha ajustada ao tamanho da narração
- Com 2 narradores: antes da vinheta só fala o 1º narrador (corte automático pela troca de voz; ver README)
- Voz nivelada entre narradores com keyframes de volume (automático; ver README)
- Narrações ficam em `Podcasts_CT/<projeto>/Originais/`; os .xml + relatórios vão para `Podcasts_CT/<projeto>/sequencias/` (use `-Saida`)
- Nome da sequência/arquivo = **o mesmo nome do arquivo da narração** (ex.: `Podcast_03.mp3` → `Podcast_03`), sem prefixo nem sufixo de estilo — é o padrão do script, não passe `-Nome` (regra de 17/11/2026)
- Responda em português. Depois de gerar, informe o ponto de corte da abertura de cada episódio para o usuário conferir.

## Projetos de vídeo / qualquer XML para o Premiere
Antes de gerar sequências para o Premiere (vídeo ou áudio), leia `Premiere_XML_guia.md` (nesta pasta): formato que o
Premiere aceita, o que importa vazio, o que não passa pelo XML e o que ainda falta validar em vídeo.

## Plataforma de decupagem (protótipo "Assistente Edição")
Antes de mexer na plataforma em `Plataforma_Decupagem/`, leia `Plataforma_Decupagem/APRENDIZADOS.md`: estado atual,
decisões do usuário, APIs, formato da exportação e próximos passos.

Não modifique `Podcasts_CT/Projeto_premiere/template_podcast_ct.prproj` nem apague `Podcasts_CT/_automacao/Sequence07_referencia.xml`.
