# Protótipo da Plataforma de Decupagem do CT — como instalar em outro PC

Este pacote tem tudo para a plataforma rodar e para continuar o desenvolvimento com o Claude.
**As chaves das APIs não vêm junto**: cada PC precisa salvar as suas (passo 3).

## O que tem aqui

| Pasta / arquivo | Para que serve |
|---|---|
| `Plataforma_Decupagem\` | A plataforma: servidor, app (`prototipo\`) e atalhos `.bat` |
| `Plataforma_Decupagem\GUIA_COMPLETO_NOVO_CHAT.md` | **Entregue este arquivo a um chat novo do Claude** para ele continuar de onde paramos |
| `Plataforma_Decupagem\APRENDIZADOS.md` | Histórico de decisões e aprendizados |
| `Plataforma_Decupagem\CODIGO_COMPLETO.md` | Cópia de segurança de todo o código em um arquivo só |
| `Videos_CT\scripts\gerar_video_ct.ps1` | Gerador do XML para o Premiere (usado na exportação) |
| `Videos_CT\scripts\lumetri_padrao.xml`, `audio_fala_preset.json` | Arquivos que o gerador lê |
| `Videos_CT\scripts\REGRAS_EDICAO_CT.md` | Regras de edição dos vídeos do CT |
| `Videos_CT\video_01.xml` | Modelo de XML que o Premiere aceita (o gerador copia o formato dele) |
| `Videos_CT\MOGRT\` | Gráficos do Premiere (Painel CT) |
| `Premiere_XML_guia.md` | Como o Premiere lê o XML |
| `CLAUDE.md` | Instruções gerais para o Claude |

## Passo a passo

1. **Copie a pasta inteira para `C:\Users\<seu usuário>\Claude Cowork\`**, mantendo a estrutura
   (`Plataforma_Decupagem` e `Videos_CT` lado a lado). O servidor acha o gerador do XML pela pasta vizinha.

2. **Instale o ffmpeg** (renderiza os motions). No PowerShell:

   ```powershell
   winget install Gyan.FFmpeg
   ```

   Opcional, só para baixar vídeos do YouTube Creative Commons:

   ```powershell
   winget install yt-dlp
   ```

3. **Salve as chaves**: dois cliques em `Plataforma_Decupagem\Salvar Chaves.bat` e cole as chaves de
   ElevenLabs (transcrição), Anthropic ou OpenRouter (IA), Pixabay e YouTube Data API (as duas últimas são opcionais).
   Elas ficam criptografadas em `%APPDATA%\PlataformaDecupagem\chaves.json`, só para aquele usuário do Windows.

4. **Abra**: dois cliques em `Plataforma_Decupagem\Abrir Plataforma.bat`. Deixe a janela preta aberta; o navegador abre
   em `http://127.0.0.1:8765/`.

## Atenção: caminhos fixos no código

A exportação usa caminhos com o usuário `gabri`. Se o usuário do Windows no outro PC tiver outro nome, troque
`C:/Users/gabri/` pelo caminho certo em `Plataforma_Decupagem\prototipo\index.html`, no bloco `const CT={...}`
(perto da linha 2996):

- `referenciaXml` → `.../Claude Cowork/Videos_CT/video_01.xml`
- `pastaMogrt` → `.../Claude Cowork/Videos_CT/MOGRT`
- `template` (transição, vinheta final, música): só é usado quando `SOMENTE_VIDEO=false`; hoje não precisa.

Ou peça ao Claude: "ajuste os caminhos do `const CT` no index.html para o usuário X".

## O que não veio (de propósito)

- **Chaves das APIs** (salve de novo no passo 3).
- **Dados do Vídeo Teste** (`teste_local\pacote.json`): dependem do vídeo original, que está no outro PC. Gere um novo
  pelo link "Salvar este vídeo como Vídeo Teste" depois de processar um vídeo.
- Projetos do Premiere de teste e arquivos de auto-save.
