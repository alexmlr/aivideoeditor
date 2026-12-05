# Plataforma de decupagem: protótipo para teste

## Como abrir
1. Dê dois cliques em **`Abrir Plataforma.bat`**. Abre uma janela preta: deixe-a aberta enquanto usa.
   O navegador abre em `http://127.0.0.1:8765/`. Se não abrir, copie esse endereço no Chrome ou no Edge.
2. Chaves: rode **`Salvar Chaves.bat`** uma vez e cole as chaves da ElevenLabs, da Anthropic ou do OpenRouter e do Pixabay.
   Elas ficam criptografadas para o seu usuário do Windows em `%APPDATA%\PlataformaDecupagem\chaves.json`, e a plataforma
   preenche os campos sozinha ao abrir. Para trocar ou apagar uma chave, rode o `.bat` de novo.
   Para ver ou editar as chaves na própria página, use a **engrenagem** no canto superior direito.
3. Escolha o idioma e quantas pessoas falam. Se tiver o roteiro, cole o texto ou envie o arquivo (.txt, .md ou .docx) no campo
   **Roteiro**. Arraste ou selecione o vídeo bruto (ou todas as partes, se a gravação foi feita em mais de um arquivo):
   ele só é lido. Confira a ordem das partes e clique em **Enviar** para começar a transcrição e a IA.
   Nos **Cortes**, o cartão "Ordem das partes" troca a ordem delas no vídeo final.
4. Espere as 4 etapas (leitura, áudio, transcrição, decupagem) e clique em **Ir para a edição**.
5. **Cortes**: revise o que a IA cortou. **Validação**: confira o que faltou gravar ou ficou diferente do roteiro (o que você
   já cortou some da lista). **Inserts**: cubra falas com imagens ou vídeos.
6. Clique em **Exportar XML**: o navegador baixa o `.xml` (e o `_graficos.json`, se houver gráficos) na pasta de Downloads.
   A plataforma acha o vídeo bruto e os inserts enviados no computador sozinha, pelo nome e tamanho do arquivo. Na primeira vez
   pode levar uns 15 s; depois ela lembra as pastas. Se não achar, o XML abre com a mídia offline e o Premiere pede para
   localizar: aponte o arquivo uma vez e ele liga o resto da mesma pasta.
7. No Premiere, no **Painel CT**: bloco 1 com o XML, bloco 2 com os gráficos e bloco 3 para o tratamento de áudio.

## O que roda onde
- **Navegador:** leitura do vídeo, extração do áudio (16 kHz, mono, com a biblioteca Mediabunny em `prototipo/lib`), chamadas à ElevenLabs, ao Claude e ao Pixabay, e a edição.
- **`abrir_plataforma.ps1`:** faz o papel do servidor. Serve a página e, ao exportar, roda `Videos_CT/scripts/gerar_video_ct.ps1`.
- O vídeo nunca sai do computador. Só o áudio vai para a ElevenLabs, e só o texto vai para o Claude.

## Limitações do protótipo
- O gerador sempre põe a vinheta final, as transições e a trilha do template, mesmo com a opção "Não".
- Os vídeos do Pixabay escolhidos ficam listados no `_plano.json` (`plataforma.brollPixabayPendentes`), mas não entram no XML.
- A procura do vídeo olha a pasta do usuário e os outros discos (não a pasta do Windows nem AppData), por até 25 s.
- Os caminhos do template, dos MOGRTs e do XML de referência são os desta máquina (constante `CT` no `index.html`).
