# Plataforma de Decupagem do CT — código completo

Gerado em 05/12/2026 15:56 a partir dos arquivos da pasta `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\`.
Cada seção traz um arquivo inteiro, exatamente como está no disco. Para recriar o projeto, salve cada bloco com o
caminho indicado (os `.ps1` em **UTF-8 com BOM**).

**Não incluídos** (não são código do projeto ou são binários):
- `prototipo/lib/mediabunny-1.66.5.min.js`, biblioteca de terceiros: baixar a versão 1.66.5 da Mediabunny;
- imagens, trilha e mockups;
- `teste_local/pacote.json` (dados do Vídeo Teste);
- chaves: ficam só no PC, criptografadas, nunca no código.

Leia antes o `GUIA_COMPLETO_NOVO_CHAT.md` (visão geral) e o `APRENDIZADOS.md` (histórico).

## Índice
1. [index.html](#1-index-html) — O app inteiro: HTML, CSS e JavaScript (Upload, Cortes, Validação, Inserts, prévia, linha do tempo, exportação).
2. [motion.js](#2-motion-js) — Etapa Motion: templates em Canvas, estilos, categorias, posições, gizmo, IA dos motions, legenda e export .mov.
3. [motion_som.js](#3-motion-som-js) — Efeitos sonoros dos motions (Web Audio): preview e WAV do export.
4. [youtube.js](#4-youtube-js) — Inserts do YouTube só Creative Commons: busca, célula, prévia sincronizada, download e créditos.
5. [teste.js](#5-teste-js) — TEMPORÁRIO (desenvolvimento): Vídeo Teste, que salva e reabre um vídeo processado sem gastar API.
6. [abrir_plataforma.ps1](#6-abrir-plataforma-ps1) — Servidor local (HttpListener): página, chaves, exportação, motion (ffmpeg), YouTube (yt-dlp), Vídeo Teste. Salvar em UTF-8 COM BOM.
7. [salvar_chaves.ps1](#7-salvar-chaves-ps1) — Guarda as chaves criptografadas com DPAPI. Salvar em UTF-8 COM BOM.
8. [Abrir Plataforma.bat](#8-abrir-plataforma-bat) — Atalho de dois cliques para o servidor.
9. [Salvar Chaves.bat](#9-salvar-chaves-bat) — Atalho de dois cliques para salvar as chaves.
10. [gerar_video_ct.ps1](#10-gerar-video-ct-ps1) — GERADOR DO XML (pertence ao chat dos vídeos do CT; a plataforma só fez edições aditivas: motions na V3 e sons em pares estéreo). Fica em Videos_CT\scripts\.

---

## 1. index.html

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\prototipo\index.html`
- Linhas: 3178
- O app inteiro: HTML, CSS e JavaScript (Upload, Cortes, Validação, Inserts, prévia, linha do tempo, exportação).

````html
<title>Assistente Edição</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&family=Inter:wght@400;500;600&family=Barlow:wght@400&family=Barlow+Condensed:wght@600;700&display=swap">
<style>
/* Layout: barra superior, cabeçalho do produto, menu de etapas à esquerda e cartão principal com prévia + roteiro Vídeo|Áudio */
:root{
  --bg:#f5f5f9; --panel:#ffffff; --sunk:#f3f2f8; --band:#f4f3fc;
  --ink:#1b1a2e; --muted:#6c6b84; --faint:#a6a5ba;
  --line:#ebeaf2; --line-strong:#d9d7e6;
  --accent:#6b5cf6; --accent-bg:#efedfe;
  --cut:#c8413a; --cut-bg:#fdecea;
  --warn:#9a6200; --warn-bg:#fdf3dc;
  --ok:#23845a; --ok-bg:#e3f5ec; --resp-n:#4a3fb8;
  --brand:#6b5cf6; --seg-on-bg:#ffffff; --seg-on-ink:#1b1a2e;
  --cortado-bg:rgba(27,26,46,.035); --cortado-ac:#8a889e; --cortado-tx:#a6a5ba; --cortado-marca:#6c6b84;
  --glow:rgba(107,92,246,0); --shadow:0 1px 2px rgba(27,26,46,.04),0 6px 20px rgba(27,26,46,.04);
  --t1:#e6e3fd; --t1i:#4a3fb8; --t2:#e1f2e9; --t2i:#22704c; --t3:#fbefd6; --t3i:#80520a; --t4:#ece6fa; --t4i:#55409a; --t5:#f9e4e1; --t5i:#9a332b;
  --display:"Poppins",system-ui,sans-serif;
  --ui:"Poppins",system-ui,-apple-system,"Segoe UI",sans-serif;
}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){
  --bg:#0a0919; --panel:#121027; --sunk:#0e0c21; --band:#1a1835;
  --ink:#eceaf9; --muted:#a19fbf; --faint:#6a6890;
  --line:#221f3d; --line-strong:#332f56;
  --accent:#7b6dfa; --accent-bg:#252058;
  --cut:#f08a82; --cut-bg:#3a1d24;
  --warn:#f0bf5e; --warn-bg:#382c14;
  --ok:#6fd3a0; --ok-bg:#15302a; --resp-n:#6fd3a0;
  --brand:#eceaf9; --seg-on-bg:#7b6dfa; --seg-on-ink:#ffffff;
  --cortado-bg:rgba(255,255,255,.025); --cortado-ac:#9896b4; --cortado-tx:#6a6890; --cortado-marca:#3e3b62;
  --glow:rgba(110,80,255,.32); --shadow:none;
  --t1:#252058; --t1i:#b9b0fb; --t2:#15302a; --t2i:#8fd9b3; --t3:#382c14; --t3i:#f0c978; --t4:#2a2342; --t4i:#bfb1f1; --t5:#3a1d24; --t5i:#f2a39c;
  color-scheme:dark}}
:root[data-theme="dark"]{
  --bg:#0a0919; --panel:#121027; --sunk:#0e0c21; --band:#1a1835;
  --ink:#eceaf9; --muted:#a19fbf; --faint:#6a6890;
  --line:#221f3d; --line-strong:#332f56;
  --accent:#7b6dfa; --accent-bg:#252058;
  --cut:#f08a82; --cut-bg:#3a1d24;
  --warn:#f0bf5e; --warn-bg:#382c14;
  --ok:#6fd3a0; --ok-bg:#15302a; --resp-n:#6fd3a0;
  --brand:#eceaf9; --seg-on-bg:#7b6dfa; --seg-on-ink:#ffffff;
  --cortado-bg:rgba(255,255,255,.025); --cortado-ac:#9896b4; --cortado-tx:#6a6890; --cortado-marca:#3e3b62;
  --glow:rgba(110,80,255,.32); --shadow:none;
  --t1:#252058; --t1i:#b9b0fb; --t2:#15302a; --t2i:#8fd9b3; --t3:#382c14; --t3i:#f0c978; --t4:#2a2342; --t4i:#bfb1f1; --t5:#3a1d24; --t5i:#f2a39c;
  color-scheme:dark}
html,body{height:100%}
body{background:radial-gradient(900px 700px at 104% 88%,var(--glow),transparent 70%) fixed,var(--bg);color:var(--ink);font-family:var(--ui);font-size:14px;display:flex;flex-direction:column}
*{box-sizing:border-box}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer;background:var(--panel);border:1px solid var(--line-strong);border-radius:8px;padding:6px 12px}
button:hover{border-color:var(--accent)}
button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,[contenteditable]:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
input,select{background:var(--panel);border:1px solid var(--line-strong);border-radius:8px;padding:5px 8px}

.top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:var(--panel);border-bottom:1px solid var(--line);padding-block:12px;padding-left:max(24px,env(safe-area-inset-left,0px));padding-right:max(24px,env(safe-area-inset-right,0px))}
.org{font-weight:600;font-size:13px;color:var(--muted);letter-spacing:.02em}
.lab{font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.seg{display:flex;padding:3px;border:1px solid var(--line);border-radius:10px;background:var(--sunk)}
.seg button{border:0;background:transparent;font-size:12px;padding:5px 12px;border-radius:7px;color:var(--muted);white-space:nowrap}
.seg button.on{background:var(--seg-on-bg);color:var(--seg-on-ink);box-shadow:0 1px 3px rgba(20,18,40,.12)}
.wrap{flex:1;min-height:0;display:flex;flex-direction:column;width:100%;max-width:none;margin:0 auto;padding-block:16px;padding-left:max(24px,env(safe-area-inset-left,0px));padding-right:max(24px,env(safe-area-inset-right,0px))}
.hero{display:flex;align-items:center;gap:22px;padding-bottom:14px;margin-bottom:16px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:10px}
.top .logo .mk{width:34px;height:34px}
.top .logo b{font-size:16px}
.logo .mk{width:40px;height:40px;border-radius:11px;background:var(--accent);display:flex;align-items:center;justify-content:center;flex:none}
.logo .mk svg{width:24px;height:24px}
.logo b{display:block;font-size:19px;font-weight:600;color:var(--brand);line-height:1.1}
.logo small{display:block;font-size:8.5px;letter-spacing:.45em;color:var(--muted);text-transform:uppercase;margin-top:2px}
.hdiv{width:1px;height:36px;background:var(--line-strong)}
.tagline{font-size:22px;font-weight:600;margin:0;letter-spacing:-.01em;text-wrap:balance}
.tagline span{font-weight:300;color:var(--muted)}
.shell{flex:1;min-height:0;display:grid;grid-template-columns:clamp(150px,10vw,180px) minmax(0,1fr);gap:16px}
:root{--vcol:clamp(200px,18vw,330px)}
.side{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px 10px;display:flex;flex-direction:column;box-shadow:var(--shadow);overflow-y:auto;min-height:0}
.side h2{font-size:14px;font-weight:600;margin:0 6px;line-height:1.35}
.side h2 em{font-style:normal;color:var(--accent)}
.okline{font-size:11px;color:var(--ok);margin:4px 6px 0}
.side hr{border:0;border-top:1px solid var(--line);margin:16px 0;width:100%}
.stepper{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.stepper li{display:flex;align-items:center;gap:9px;padding:9px 6px;white-space:nowrap;border-radius:10px;font-size:13px;color:var(--muted);position:relative}
.stepper li:not(:last-child)::after{content:"";position:absolute;left:19px;top:36px;height:16px;width:1px;background:var(--line-strong)}
.stepper .dot{width:27px;height:27px;border-radius:50%;border:1px solid var(--line-strong);display:flex;align-items:center;justify-content:center;background:var(--panel);flex:none;color:var(--muted)}
.stepper .dot svg{width:13px;height:13px}
.stepper li.done{color:var(--ink)}
.stepper li.done .dot{color:var(--ok);border-color:var(--ok)}
.stepper li.on{background:var(--accent-bg);color:var(--ink);font-weight:600}
.stepper li.on .dot{background:var(--accent);border-color:var(--accent);color:#fff}
.meta{padding:0 6px;display:flex;flex-direction:column;gap:12px}
.meta .v{font-size:12px;font-weight:500;margin-top:2px;overflow-wrap:anywhere}
.mainc{background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden}
.prog{display:flex;align-items:center;gap:6px;padding:16px 24px;border-bottom:1px solid var(--line)}
.prog i{flex:1;height:5px;border-radius:99px;background:var(--line)}
.prog i.f{background:var(--accent)}
.prog span{font-size:11px;font-weight:600;margin-left:12px;white-space:nowrap}
.mhead{padding:14px 24px 12px}
.mhead h1{font-size:20px;font-weight:600;margin:0;letter-spacing:-.01em}
.mhead p{margin:4px 0 0;font-size:13px;color:var(--muted)}
.mhrow{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.hstats{display:flex;gap:6px}
.hstats span{display:inline-flex;align-items:baseline;gap:5px;height:26px;padding:0 10px;border:1px solid var(--line);border-radius:7px;background:var(--sunk);font-size:11.5px;color:var(--muted);line-height:24px}
.hstats b{font-size:14px;color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
/* o resumo do cartão dos cortes só aparece no expandido (onde o título com o resumo some) */
#cutsum{display:none}

.top{display:flex;align-items:center;gap:18px;flex-wrap:wrap;background:var(--panel);border-bottom:1px solid var(--line);padding-block:10px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.brand{font-family:var(--display);font-size:22px;letter-spacing:.04em;text-transform:uppercase;display:flex;align-items:center;gap:8px}
.brand i{width:22px;height:16px;border:2px solid var(--ink);border-radius:3px;display:inline-block;position:relative}
.brand i::after{content:"";position:absolute;left:6px;top:2px;border-left:7px solid var(--ink);border-top:4px solid transparent;border-bottom:4px solid transparent}
.steps{display:flex;gap:4px;flex:1;flex-wrap:wrap}
.step{font-size:13px;padding:5px 12px;border-radius:7px;color:var(--muted)}
.step.done{color:var(--ok)}
.step.done::before{content:"✓ "}
.step.on{background:var(--accent-bg);color:var(--accent);font-weight:500}
.who{display:flex;align-items:center;gap:10px}
.themebtn{display:flex;align-items:center;gap:6px;font-size:13px;padding:5px 10px;white-space:nowrap}
.themebtn .ic{font-size:15px;line-height:1}
.av{width:30px;height:30px;border-radius:50%;background:var(--accent-bg);color:var(--accent);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600}

.main{flex:1;min-height:0;display:grid;grid-template-columns:clamp(360px,30vw,560px) minmax(0,1fr);gap:20px;padding:0 24px 20px}
.left{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0;overflow:hidden}
.left>*{flex:none}
.left>.card{padding:12px}
.left>.lib{flex:1 1 0;min-height:0;padding:0}
.left .prev{width:min(100%,calc(clamp(110px,calc(100vh - 960px),44vh)*16/9));margin:0 auto}
.rbtn{padding:5px 2px}
.rbtn .ri{width:32px;height:32px}
.rail{padding:8px 6px}
@media (max-height:820px) and (min-width:1101px){
  .hero{display:none}
  .mhead{padding:10px 24px 8px}
  .mhead p{display:none}
  .wrap{padding-block:14px}
  .left .prev{width:min(100%,calc(clamp(110px,calc(100vh - 800px),40vh)*16/9))}
}
.lib .libmain{overflow-y:auto;min-height:0}
.card{background:var(--sunk);border:1px solid var(--line);border-radius:14px;padding:16px}
.prev{aspect-ratio:16/9;max-width:100%;background:#16142c;border-radius:10px;display:flex;align-items:center;justify-content:center;overflow:hidden;color:var(--faint);position:relative}
.prev img{width:100%;height:100%;object-fit:contain}
.prev{container-type:inline-size}
.stage{position:absolute;inset:0;overflow:hidden}
.stage>svg.pres{position:absolute;inset:0;width:100%;height:100%}
.le{position:absolute;left:3%;top:8%;width:40%}
.le svg{width:100%;display:block;overflow:visible}
.let{position:absolute;left:47.5%;top:13%;width:42%;height:76%;display:flex;align-items:center;justify-content:center;text-align:center;font-family:"Inter",system-ui,sans-serif;font-weight:600;color:#e8eaee;font-size:2.2cqw;line-height:1.12;text-wrap:balance;overflow:hidden}
.cl{position:absolute;right:5%;top:0;width:27%;height:80%}
.clp{position:absolute;inset:0;background:#36424a;border-radius:0 0 0 22%/0 0 0 14%;padding:16% 10% 8%;color:#eef1f3;font-family:"Barlow","Inter",sans-serif;font-size:2.2cqw;line-height:1.22;overflow:hidden}
.clp .gap{height:.85em}
.cli{position:absolute;right:5%;top:1%;width:12%}
.clb{position:absolute;left:-6%;bottom:-7%;width:15%}
.ltx{width:100%;margin-top:6px;font-size:13px;line-height:1.4;padding:6px 8px;border:1px solid var(--line-strong);border-radius:7px;background:var(--panel);color:var(--ink);resize:vertical;font-family:var(--ui)}
.lhint{font-size:11px;color:var(--muted);margin-top:3px}
.lhint.warn{color:var(--warn)}
.play{width:56px;height:56px;border-radius:50%;border:2px solid currentColor;position:relative}
.play::after{content:"";position:absolute;left:21px;top:16px;border-left:18px solid currentColor;border-top:11px solid transparent;border-bottom:11px solid transparent}
.prevcap{font-size:10.5px;color:var(--muted);margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tl{display:flex;height:7px;border-radius:4px;overflow:hidden;gap:1px;margin-top:6px}
.legend{display:flex;gap:10px;font-size:10.5px;color:var(--muted);margin-top:5px;flex-wrap:wrap}
.legend span::before{content:"";display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:4px;vertical-align:0;background:var(--c)}
.lhead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
.ltitle{font-family:var(--display);font-size:20px;text-transform:uppercase;letter-spacing:.04em;margin:0}
.packs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
.pack{padding:0;border-radius:9px;overflow:hidden;text-align:left;background:var(--panel);border:2px solid transparent;box-shadow:0 0 0 1px var(--line)}
.pack:hover{border-color:var(--line-strong)}
.pack.on{border-color:var(--accent);box-shadow:none}
.pack .cov{aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#000}
.pack .cov img{width:100%;height:100%;object-fit:cover;display:block}
.pack .pn{display:block;font-size:12px;font-weight:500;padding:6px 8px 1px}
.pack .pc{display:block;font-size:11px;color:var(--muted);padding:0 8px 7px}
.vhead{font-size:12px;color:var(--muted);margin:14px 0 8px}
.vars{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.var{padding:0;border-radius:9px;overflow:hidden;text-align:left;background:var(--panel);border:2px solid transparent;box-shadow:0 0 0 1px var(--line)}
.var:hover{border-color:var(--line-strong)}
.var.on{border-color:var(--accent);box-shadow:none}
.var .cov{aspect-ratio:16/9;background:#000;overflow:hidden;display:flex;align-items:center;justify-content:center}
.var .cov img{width:100%;height:100%;object-fit:cover;display:block}
.var .vn{display:block;font-size:13px;font-weight:500;padding:7px 9px 1px}
.var .vu{display:block;font-size:11px;color:var(--muted);padding:0 9px 8px;line-height:1.35}
.lib{display:grid;grid-template-columns:78px minmax(0,1fr);padding:0;overflow:hidden}
.rail{display:flex;flex-direction:column;gap:4px;padding:12px 6px;border-right:1px solid var(--line);background:transparent}
.rbtn{display:flex;flex-direction:column;align-items:center;gap:4px;border:0;background:transparent;padding:8px 2px;font-size:11px;color:var(--muted);border-radius:8px}
.rbtn:hover{color:var(--ink)}
.rbtn .ri{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center}
.rbtn .ri svg{width:22px;height:22px}
.rbtn.on{color:var(--ink);font-weight:500}
.rbtn.on .ri{background:var(--accent-bg);color:var(--accent)}
.libmain{padding:12px 14px 14px;min-width:0}
.search{display:flex;align-items:center;gap:8px;border:1px solid var(--line-strong);border-radius:999px;padding:7px 14px;background:var(--panel);color:var(--muted)}
.search:focus-within{border-color:var(--accent)}
.search svg{width:18px;height:18px;flex:none}
.search input{border:0;padding:0;background:transparent;flex:1;min-width:0;font-size:14px;outline:none}
.lib .packs{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}
.lib .pack{border-radius:999px;padding:4px 12px;font-size:12px;border:1px solid var(--line-strong);box-shadow:none;display:flex;gap:6px;align-items:center}
.lib .pack.on{background:var(--accent-bg);color:var(--accent);border-color:var(--accent)}
.lib .pack .pc{color:inherit;opacity:.75;padding:0;font-size:11px}
.tris{display:flex;flex-direction:column;gap:10px}
.trk{border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--panel)}
.trk.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.trow{display:flex;align-items:center;gap:10px}
.pbtn{width:38px;height:38px;border-radius:50%;padding:0;flex:none;display:flex;align-items:center;justify-content:center;background:var(--ink);color:var(--panel);border-color:var(--ink)}
.pbtn svg{width:16px;height:16px}
.wave{flex:1;min-width:0;height:44px;display:block;cursor:pointer}
.tmeta{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap}
.tn{font-weight:500;font-size:14px}
.tsub{font-size:12px;color:var(--muted)}
.ttags{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
.ttags span{font-size:11px;padding:1px 8px;border-radius:999px;background:var(--sunk);color:var(--muted)}
.use{font-size:12px;padding:5px 10px}
.trk.on .use{background:var(--accent);color:#fff;border-color:var(--accent)}
.vol{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;color:var(--muted)}
.vol input{flex:1;accent-color:var(--accent)}
.vol output{min-width:48px;text-align:right;font-variant-numeric:tabular-nums}
.none{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;color:var(--muted)}
.vsec{border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--panel)}
.vsec+.vsec{margin-top:10px}
.vrow{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.vt{font-weight:600;font-size:14px}
.yn button{min-width:52px}
.vsec .vars{margin-top:10px;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.vsec .var .vn{font-size:12px;padding:5px 7px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vsec .var .vu{font-size:10.5px;padding:0 7px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vsec .mock{font-size:11px;font-family:var(--ui);text-transform:none;letter-spacing:0;font-weight:500}
.vact{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.vact button{font-size:12px;padding:6px 10px;display:flex;align-items:center;gap:6px}
.vact button svg{width:14px;height:14px}
.vact button.on{background:var(--accent-bg);color:var(--accent);border-color:var(--accent)}
.vpick{margin-top:10px;border:1px dashed var(--line-strong);border-radius:10px;padding:10px}
.vpick .vars{margin-top:8px}
.vsec.off .vt{color:var(--muted)}
[hidden]{display:none!important}
.transport{display:flex;align-items:center;gap:10px;margin-top:12px}
.tbtn{flex:1 1 0;min-width:0;height:48px;border-radius:12px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--panel);border:1px solid var(--line-strong);color:var(--ink);font-size:14px;font-weight:600;white-space:nowrap;transition:transform .08s,background .15s}
.tbtn svg{width:20px;height:20px;flex:none}
.tbtn:hover{border-color:var(--accent);color:var(--accent)}
.tbtn:active{transform:scale(.97)}
.tbtn.tplay{flex-grow:1.3;background:var(--accent);border-color:var(--accent);color:#fff}
.tbtn.tplay svg{width:22px;height:22px}
.tbtn.tplay:hover{color:#fff;filter:brightness(1.08)}
.tbtn.ativo:not(.tplay){background:var(--accent-bg);border-color:var(--accent);color:var(--accent)}
.tbtn.tplay.ativo{box-shadow:0 0 0 4px var(--accent-bg)}
.tbtn.tplay .ic-pause,.tbtn.tplay.ativo .ic-play{display:none}
.tbtn.tplay.ativo .ic-pause{display:block}
/* Tocar/Pausar e Do começo redondos, só ícone, nos dois layouts (padrão pedido pelo usuário) */
.transport .tbtn{flex:none;padding:0;border-radius:50%}
.transport .tbtn span{display:none}
.transport .tbtn.tplay{width:70px;height:70px}
.transport .tbtn.tplay svg{width:30px;height:30px}
.transport #bRestart{width:52px;height:52px}
.transport #bRestart svg{width:22px;height:22px}
.transport .ttime{margin-left:auto}
/* 03/12 (normal e expandido, horizontal): Tocar e Do começo ao lado da linha do tempo; o tempo fica em cima do
   Do começo (menor). Grade do cartão: [controles | zoom + linha do tempo], legenda embaixo */
.left>.card:first-child{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:16px;align-items:end}
.left>.card:first-child>.prev{grid-column:1/-1}
.left>.card:first-child>.transport{grid-column:1;grid-row:2/4;align-self:end;margin:0 0 4px;display:grid;grid-template-columns:auto auto;grid-template-rows:auto auto;align-items:center;gap:6px 10px}
.left>.card:first-child>.transport #bPlay{grid-column:1;grid-row:1/3}
.left>.card:first-child>.transport .ttime{grid-column:2;grid-row:1;margin:0;min-width:0;text-align:center;font-size:13px}
.left>.card:first-child>.transport #bRestart{grid-column:2;grid-row:2;justify-self:center;width:38px;height:38px}
.left>.card:first-child>.transport #bRestart svg{width:17px;height:17px}
.left>.card:first-child>.tzoombar{grid-column:2;grid-row:2}
.left>.card:first-child>.tscroll{grid-column:2;grid-row:3}
.left>.card:first-child>.legend{grid-column:1/-1;grid-row:4}
.left>.card:first-child>.prevcap{grid-column:1/-1}
/* Motion (05/12, pedido do usuário): contadores no espaço acima do Tocar; título e instrução numa linha só */
.left>.card:first-child>.transport>.moleg{grid-column:1/-1;grid-row:1}
/* switch Legendas da Validação em diante (05/12); nos Cortes não aparece */
#view-ed:not(.modo-validacao):not(.modo-edicao):not(.modo-motion) .leg-only{display:none!important}
:is(.modo-motion,.modo-validacao,.modo-edicao) .left>.card:first-child>.transport #bPlay{grid-row:2/4}
:is(.modo-motion,.modo-validacao,.modo-edicao) .left>.card:first-child>.transport .ttime{grid-row:2}
:is(.modo-motion,.modo-validacao,.modo-edicao) .left>.card:first-child>.transport #bRestart{grid-row:3}
:is(.modo-motion,.modo-validacao,.modo-edicao) .left>.card:first-child>.transport{row-gap:6px}
/* switch Legendas (05/12): width:0 + min-width:100% para não alargar a coluna do Tocar (linha do tempo igual às outras etapas) */
.moleg{display:flex;align-items:center;justify-content:space-between;gap:8px;width:0;min-width:100%;margin:0 0 8px;padding:7px 10px;border:1px solid var(--line-strong);border-radius:9px;background:var(--sunk);color:var(--ink);font-size:12.5px;font-weight:500;cursor:pointer}
.moleg i{position:relative;flex:none;width:30px;height:17px;border-radius:99px;background:var(--line-strong);transition:background .15s}
.moleg i::after{content:'';position:absolute;left:2px;top:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .15s}
.moleg[aria-checked="true"]{border-color:var(--accent)}
.moleg[aria-checked="true"] i{background:var(--accent)}
.moleg[aria-checked="true"] i::after{transform:translateX(13px)}
/* legenda no preview, no padrão do YouTube: centralizada embaixo, texto branco em fundo preto 75%, até 2 linhas */
.prevleg{position:absolute;left:50%;bottom:6%;transform:translateX(-50%);z-index:3;max-width:94%;white-space:nowrap;text-align:center;pointer-events:none;line-height:1.3}
.prevleg span{background:rgba(8,8,8,.75);color:#fff;font-family:"Roboto","Segoe UI",Arial,sans-serif;font-weight:500;padding:.08em .35em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.prevleg:empty{display:none}
.modo-motion .mhead{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.modo-motion .mhead #edp{margin:0}
.modo-motion .mhead #edp::before{content:'|';margin-right:12px;color:var(--line-strong)}
.tbtn.texp{position:absolute;right:10px;bottom:10px;z-index:4;width:38px;height:38px;padding:0;border-radius:9px;background:rgba(12,10,28,.62);border-color:rgba(255,255,255,.22);color:#fff;opacity:.85}
.tbtn.texp:hover{opacity:1;color:#fff;border-color:var(--accent);background:rgba(12,10,28,.82)}
.tbtn.texp svg{width:18px;height:18px}
.tbtn.texp.tenq{right:56px}
.tbtn.tenq .ic-max,.tbtn.tenq .ic-min{display:none}
#view-ed:not(.tem-video) #bEnq{display:none}
.dlg.dlgenq{width:fit-content;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px)}
.dlgenq .enq{grid-template-columns:auto 300px}
.enqaplicar{width:100%;margin-top:18px;padding:12px 16px;font-size:15px;font-weight:600;border-radius:11px}
.dlgenq .enq{margin:0;border:0;padding:0;background:none}
.dlgenq .dlghead{gap:12px}
.enqchips{display:flex;gap:6px;flex-wrap:wrap;flex:1}
.enqchips button{font-size:12px;padding:4px 10px;border-radius:99px}
.enqchips button.on{background:var(--accent);border-color:var(--accent);color:#fff}
@media (max-width:1100px){.tbtn.texp{display:none}}
.tbtn.texp .ic-min,.expandido .tbtn.texp .ic-max{display:none}
.expandido .tbtn.texp .ic-min{display:block}
/* layout expandido (opção A): preview grande em cima, controles e linha do tempo na largura toda, roteiro embaixo */
@media (min-width:1101px){
  body.ct-exp .hero,.expandido>.mhead,.expandido .right>.rhead,.expandido .right>.foot{display:none}
  /* layout A (03/12): vídeo e roteiro lado a lado. Esquerda: preview, play/tempo + zoom, linha do tempo e Concluir;
     direita: o roteiro na altura toda, com a fala que está tocando sempre no meio (seguirRoteiro) */
  .expandido:not(.vertical) .main{grid-template-columns:minmax(0,1.65fr) minmax(360px,1fr);grid-template-rows:minmax(0,1fr);gap:16px;padding-top:14px}
  .expandido:not(.vertical) .left{overflow-y:auto}
  /* 03/12: a coluna da esquerda tem a MESMA disposição do layout normal (botões, tempo, zoom, linha do tempo, legenda e o
     cartão do Concluir/Validar/Exportar separado embaixo); no expandido só muda o tamanho */
  .expandido:not(.vertical) .left .prev,.expandido.modo-cortes:not(.vertical) .left .prev,.expandido.modo-edicao:not(.vertical) .left .prev,.expandido.modo-validacao:not(.vertical) .left .prev,.expandido.modo-motion:not(.vertical) .left .prev{width:min(100%,calc(clamp(240px,calc(100vh - 520px),70vh)*16/9));margin:0 auto}
  .expslot{margin-top:16px}
  .expslot>.card{background:none;border:0;padding:0;border-radius:0}
  .expslot .lab,.expslot .sub:not(#expmsg){display:none}
  .expslot .cutcard,.expslot .inscard{display:flex;flex-direction:column;align-items:stretch;gap:12px}
  .expslot .cutcard .csg,.expslot .csg{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:0!important}
  .expandido .left>.card:first-child>.expslot{margin-top:14px;display:flex;flex-direction:column}
  .expslot #valida,.expslot .exprow,.expslot #conferir{margin-top:0!important;order:-2}
  .expslot #conferir{width:100%;padding:12px 14px}
  .expslot .valsum .csg{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))}
  .expslot .valcard{display:flex;flex-direction:column;gap:12px}
  .expslot #expmsg{order:-1}
  .expslot .csg span{padding:8px 6px;font-size:11px}
  .expslot .csg b{font-size:18px}
  .expslot .inscard .csg .sw{padding:8px 6px}
  .expslot .inscard .csg{grid-template-columns:repeat(3,minmax(0,1fr))}
  .expslot #valida,.expslot .exprow{width:100%}
  .expslot #valida,.expslot .exprow .export{padding:12px 14px;width:100%}
  .expslot #expmsg{margin-top:0!important}

  /* ---- vídeo vertical (02/12): vídeo em pé à esquerda, texto à direita, linha do tempo na largura toda embaixo ----
     normal (P2 espelhado): resumo e Validar/Exportar embaixo do vídeo; expandido (G1): vídeo na altura toda e resumo embaixo do texto */
  #view-ed.vertical .main{grid-template-columns:auto minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:14px 20px}
  #view-ed.vertical .left{grid-column:1;grid-row:1;overflow:visible}
  #view-ed.vertical .right{grid-column:2;grid-row:1;min-height:0}
  #view-ed.vertical .left>.card:first-child{display:block}
  #view-ed.vertical .left .prev{aspect-ratio:9/16;width:calc(clamp(240px,calc(100vh - 780px),70vh)*9/16);max-width:none;margin:0}
  #view-ed.vertical.expandido .main{padding-top:14px}
  #view-ed.vertical.expandido .left .prev{width:calc(clamp(320px,calc(100vh - 360px),85vh)*9/16)}
  #view-ed.vertical .left .cutcard .csg{grid-template-columns:repeat(2,minmax(0,1fr))}
  #view-ed.vertical .left .inscard .csg{grid-template-columns:repeat(3,minmax(0,1fr))}
  #view-ed.vertical .left .cutcard .sub:not(#expmsg):not(#baixarMsg){display:none}
  .vstrip{grid-column:1/-1;grid-row:2;display:grid;grid-template-columns:150px minmax(0,1fr);grid-template-rows:auto auto;column-gap:20px;padding:10px 14px 12px}
  .vstrip>.transport{grid-column:1;grid-row:1/3;align-self:end;margin:0 0 12px;display:grid;grid-template-columns:auto auto;justify-content:start;align-items:center;gap:8px 10px}
  .vstrip .transport .ttime{order:-1;grid-column:1/-1;min-width:0;margin-left:0;text-align:left;font-size:15px}
  .vstrip>.tzoombar{grid-column:2;grid-row:1;justify-self:end;width:min(380px,100%);margin:0}
  .vstrip>.tscroll{grid-column:2;grid-row:2;margin-top:4px}
  .vstrip>.legend{display:none}
  .vstrip .tline{padding-top:36px;margin-top:0}
  .vstrip .tneedle{top:26px}
  .vstrip .ttip{top:-13px;left:13px;transform:none!important;font-size:12px;padding:2px 8px}
  .vstrip .tneedle.borda-dir .ttip{left:auto;right:13px}
  .vstrip .tline .tl{height:40px;margin-top:6px}
  .vside{display:flex;gap:16px;align-items:center;padding:10px 14px;border-top:1px solid var(--line-strong);background:var(--sunk)}
  .vside>.card{flex:1;background:none;border:0;padding:0;border-radius:0;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .vside .lab,.vside .sub:not(#expmsg):not(#baixarMsg){display:none}
  .vside .csg,.vside .valsum .csg{display:flex!important;gap:6px;margin:0!important;flex:1}
  .vside .csg span{flex:1;padding:5px 8px}
  .vside .valsum{flex:1}
  .vside .valsum .vnote{display:none}
  .vside #valida,.vside #conferir,.vside .exprow,.vside .bancobox{margin:0!important;width:auto;flex:none}
  .vside #valida,.vside #conferir,.vside .exprow .export{padding:11px 20px;white-space:nowrap;width:auto}
  .vside .bancobox button{width:auto;white-space:nowrap}
  .vside #expmsg,.vside #baixarMsg{flex-basis:100%;margin:0!important}
}
.ttime{flex:none;min-width:96px;text-align:right;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--ink)}
.modo-cortes .stats{grid-template-columns:1fr 1fr}
.modo-edicao .prevcap{display:none}
.inscard .csg .sw{margin:0;padding:6px 8px;justify-content:center;border-radius:8px}
.inscard .csg .swt b{font-size:11px}
/* "Tratar áudio" saiu dos Inserts por enquanto (volta numa etapa própria): o resumo fica com 3 números */
.inscard .csg{grid-template-columns:repeat(3,minmax(0,1fr))}
.inscard .csg .sw[hidden]{display:none!important}
.bancobox{margin-top:10px}
.bancobox button{width:100%;padding:9px 12px;border-radius:10px;font-size:13px;font-weight:600;border:1px solid var(--accent);color:var(--accent);background:var(--accent-bg)}
.bancobox button:disabled{opacity:.5;cursor:default}
.bancobox .sub{margin-top:6px;font-size:11.5px;line-height:1.4}
.expslot .bancobox{order:-1;margin-top:0}
.addins{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;height:40px;border:1.5px dashed var(--line-strong);border-radius:10px;background:transparent;color:var(--muted);font-size:12.5px;font-weight:500}
.addins .pl{font-size:20px;line-height:1;color:var(--accent);font-weight:400}
.addins:hover,.addins[aria-expanded="true"]{border-color:var(--accent);color:var(--accent);background:var(--accent-bg)}
.insact{display:flex;gap:6px;margin-top:6px}
.insact button{flex:1;font-size:12px;padding:4px 8px}
.insact .rem:hover{border-color:var(--cortado-ac);color:var(--ink)}
.modo-cortes .prevcap{display:none}
.tzoombar{display:flex;align-items:center;gap:8px;margin-top:16px;margin-bottom:4px;font-size:12px;color:var(--muted)}
.tzoombar label{font-weight:600;letter-spacing:.04em}
.tzoombar input{flex:1;min-width:0;accent-color:var(--accent);padding:0;border:0;background:transparent}
.tzoombar button{width:22px;height:22px;padding:0;border-radius:6px;font-size:13px;line-height:1;display:inline-flex;align-items:center;justify-content:center}
.tzoombar b{min-width:38px;text-align:right;color:var(--ink);font-variant-numeric:tabular-nums}
.tscroll{overflow-x:auto;overflow-y:hidden;padding-bottom:10px;scrollbar-width:thin;scrollbar-color:var(--line-strong) transparent}
.tscroll::-webkit-scrollbar{height:8px}
.tscroll::-webkit-scrollbar-thumb{background:var(--line-strong);border-radius:99px}
.tscroll .tline{margin-top:0}
.tline{position:relative;margin-top:22px;padding-top:58px;cursor:ew-resize;touch-action:none;user-select:none;outline:none}
/* nada da linha do tempo (marcas, rótulos, cabeça da agulha) passa da borda: a barra de rolagem só aparece com zoom
   e vai exatamente até o fim do vídeo */
.tscroll .tline{overflow-x:clip;overflow-y:visible}
.tline:focus-visible{box-shadow:0 0 0 2px var(--accent);border-radius:6px}
.truler{position:relative;height:18px;border-bottom:1px solid var(--line-strong)}
.truler i{position:absolute;bottom:0;width:1px;height:5px;background:var(--faint)}
.truler i.mj{height:10px;background:var(--muted)}
.truler b{position:absolute;bottom:8px;font-size:10px;color:var(--muted);font-weight:500;padding-left:4px;line-height:1}
.tline .tl{height:46px;margin-top:8px;border-radius:6px;gap:0;position:relative;display:block;background:var(--line);overflow:visible}
.tline .tl .tseg{position:absolute;top:0;bottom:0}
.tline .tl .tseg.ap{background:color-mix(in srgb,var(--accent) 72%,#ffffff)}
.tline .tl .tseg.ap:nth-child(even){background:color-mix(in srgb,var(--accent) 62%,#ffffff)}
.tline .tl .tseg.ins{background:color-mix(in srgb,var(--ok) 72%,#ffffff)}
.tline .tl .tseg.ins:nth-child(even){background:color-mix(in srgb,var(--ok) 62%,#ffffff)}
.tline .tl .tmk{background:var(--cortado-marca)!important}
.tline .tl .tmk{position:absolute;top:-4px;bottom:-4px;width:4px;margin-left:-2px;background:var(--cut);border-radius:2px;z-index:1;cursor:help;box-shadow:0 0 0 1.5px var(--panel)}
.tline .tl .tmk.grande{width:6px;margin-left:-3px}
.tline .tl+.tneedle,.tneedle{position:absolute;top:44px;bottom:-8px;width:2px;margin-left:-1px;background:var(--ink);left:0;pointer-events:none;z-index:3;border-radius:2px}
.thead{position:absolute;top:-2px;left:50%;width:16px;height:16px;margin-left:-8px;margin-top:-8px;background:var(--ink);border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 1px 4px rgba(0,0,0,.4)}
.ttip{position:absolute;top:-38px;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--panel);font-size:13px;font-weight:600;padding:4px 10px;border-radius:7px;white-space:nowrap;font-variant-numeric:tabular-nums}
.truler b{font-size:11px}
.tneedle.borda-esq .ttip{transform:translateX(-6px)}
.tneedle.borda-dir .ttip{transform:translateX(calc(-100% + 6px))}
.tline.arrastando .tneedle,.tline:hover .tneedle{width:3px;margin-left:-1.5px}
.tneedle.borda-esq .ttip{transform:translateX(-9px)}
.tneedle.borda-dir .ttip{transform:translateX(calc(-100% + 9px))}
.modo-cortes .ed-only,.modo-edicao .cut-only{display:none!important}
.resp{display:flex;align-items:center;gap:14px;margin-top:6px;font-size:11px;color:var(--muted);opacity:.7;flex-wrap:wrap}
.row:hover .resp,.resp:focus-within{opacity:1}
.resp .rg{display:inline-flex;align-items:center;gap:4px;padding:2px 4px;border:1px solid var(--line-strong);border-radius:7px;background:color-mix(in srgb,var(--panel) 70%,transparent)}
.resp button{width:20px;height:20px;padding:0;border-radius:5px;font-size:12px;line-height:1;display:inline-flex;align-items:center;justify-content:center;color:var(--ink);border-color:var(--line-strong)}
.resp button:hover{color:var(--accent);border-color:var(--accent)}
.resp b{min-width:22px;text-align:center;font-weight:500;font-variant-numeric:tabular-nums;color:var(--resp-n);font-size:12px}
.resp b.on{color:var(--resp-n);font-weight:700}
.resp em{font-style:normal}
.resp .rg:first-child em{margin-right:4px}
.resp .rfim{margin-left:auto}
.resp .rfim em{margin-left:4px}
.modo-edicao .resp,.row.cut .resp{display:none}
.modo-cortes .vc{display:none}
.modo-cortes .row,.modo-cortes .rhead{grid-template-columns:28px minmax(0,1fr)}
.modo-cortes .rhead div:nth-child(2){display:none}
.modo-cortes .ac{padding-left:20px}
.modo-edicao .row.cut,.modo-edicao .band.vazio,.modo-edicao .tag{display:none}
.modo-edicao .tx .w.wc{display:none}
.modo-edicao .ac{cursor:default}
.modo-edicao .ac:hover{background:transparent}
.modo-edicao .tx .w{cursor:pointer;border-radius:3px}
.modo-edicao .tx .w:hover{background:var(--accent-bg);color:inherit}
/* Inserts: palavras selecionadas viram o termo de busca no banco de vídeos */
.tx .w.wsel,.modo-edicao .tx .w.wsel:hover{background:color-mix(in srgb,var(--accent) 30%,transparent);color:var(--ink);box-shadow:0 0 0 1px color-mix(in srgb,var(--accent) 60%,transparent)}
.selbusca{display:flex;flex-direction:column;gap:6px;margin-bottom:8px;padding:8px;border:1px solid var(--accent);border-radius:10px;background:var(--accent-bg)}
.selbusca .sq{font-size:12px;color:var(--ink);line-height:1.35}
.selbusca .sq q{font-style:italic}
.selbusca .sbr{display:flex;gap:6px}
.selbusca .buscasel{flex:1;background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600;font-size:12.5px;padding:7px 10px;border-radius:8px}
.selbusca .limpasel{font-size:12px;padding:6px 10px;border-radius:8px}
.modo-cortes .left .prev,.modo-validacao .left .prev,.modo-edicao .left .prev,.modo-motion .left .prev{width:min(100%,calc(clamp(160px,calc(100vh - 760px),56vh)*16/9))}
/* Cortes, Validação e Inserts (03/12): o roteiro perde ~1/6 da largura e o preview ganha esse espaço */
.modo-cortes .main,.modo-validacao .main,.modo-edicao .main,.modo-motion .main{grid-template-columns:minmax(360px,1fr) minmax(0,1fr)}
.cutcard .sub{display:none}
/* mensagens da exportação e do download dos vídeos do banco precisam aparecer (o cartão dos inserts também é .cutcard) */
.cutcard #expmsg,.cutcard #baixarMsg{display:block}
#expmsg:empty{display:none}
.tscroll+.legend{margin-top:6px}
.tline:focus-visible{box-shadow:none}
.tline:focus-visible .tl{box-shadow:0 0 0 2px var(--accent)}
.cutcard .csg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px}
.cutcard .csg span{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:6px 8px;font-size:11px;color:var(--muted);text-align:center}
.cutcard .csg b{display:block;font-size:16px;color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
.tx .w{cursor:pointer;border-radius:3px;padding:0 1px}
.tx .w:hover{background:var(--accent-bg);color:var(--accent)}
.tx .w.wc{text-decoration:line-through;color:var(--cortado-tx);background:var(--cortado-bg);box-shadow:inset 0 -1px 0 var(--cortado-ac)}
.row.cut .tx .w{cursor:inherit}
.row.cut .tx .w:hover{background:transparent;color:inherit}
.pctl{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:8px 12px;background:linear-gradient(transparent,rgba(0,0,0,.7));color:#fff;font-size:12px;font-variant-numeric:tabular-nums}
.pctl button{background:rgba(255,255,255,.18);border:0;color:#fff;width:32px;height:32px;border-radius:50%;padding:0;font-size:12px;flex:none}
.pctl button:hover{background:rgba(255,255,255,.3)}
.pbar{position:relative;flex:1;min-width:0;height:18px;cursor:pointer;touch-action:none}
.pbar::before{content:"";position:absolute;left:0;right:0;top:7px;height:4px;border-radius:99px;background:rgba(255,255,255,.3)}
.pfill{position:absolute;left:0;top:7px;height:4px;border-radius:99px;background:#7b6dfa;width:0}
.pknob{position:absolute;top:2px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.4);left:0}
.pmarks i{position:absolute;top:5px;width:2px;height:8px;margin-left:-1px;background:rgba(255,255,255,.55);border-radius:1px}
.pbar:focus-visible{outline:2px solid #7b6dfa;outline-offset:2px;border-radius:4px}
.prev video{cursor:pointer}
.row.playing .ac{box-shadow:inset 3px 0 0 var(--accent);background:var(--accent-bg)}
.tx .w.wnow{background:var(--accent);color:#fff;border-radius:3px}
.tx .w.wnow.wc{background:var(--cortado-marca);color:var(--ink)}
.tcode{font-size:11px;color:var(--muted);margin-right:8px;padding:0 6px;border-radius:5px;border:1px solid var(--line);background:var(--panel);font-variant-numeric:tabular-nums;vertical-align:1px}
.tcode:hover{color:var(--accent);border-color:var(--accent)}
.th video{width:100%;height:100%;object-fit:cover;display:block}
.proc li.err .pd{border-color:var(--cut);color:var(--cut)}
.proc li.err .bar i{background:var(--cut)}
.perr{grid-column:2/4;color:var(--cut)!important;font-size:11.5px;overflow-wrap:anywhere}
.exprow{display:flex;gap:8px;align-items:stretch}
.exprow input{flex:1;min-width:0;font-size:12px}
.exprow .export{width:auto;white-space:nowrap;padding:9px 18px}
.keys{display:flex;flex-direction:column;gap:10px}
/* processos em andamento (áudio, transcrição, IA, cópia leve): barrinhas no topo; a lista detalhada só aparece se der erro */
.tarefas{flex:1;display:flex;gap:16px;justify-content:center;align-items:center;min-width:0;flex-wrap:wrap}
.tarefa{display:flex;flex-direction:column;gap:3px;width:200px;font-size:11px;color:var(--muted)}
.tarefa span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.proc[hidden]{display:none}
/* barra grande do processamento (abaixo das etapas): enche durante áudio/transcrição/IA e fica verde no fim */
.procbar{padding:10px 24px 14px;border-bottom:1px solid var(--line)}
.procbar[hidden]{display:none}
.pbtxt{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:13px;margin-bottom:7px;color:var(--ink)}
.pbtxt b{font-variant-numeric:tabular-nums;font-size:12.5px}
.pbbar{height:10px;border-radius:99px;background:var(--line);overflow:hidden}
.pbbar i{display:block;height:100%;width:0;background:var(--accent);border-radius:99px;transition:width .35s}
.procbar.ok .pbbar i{background:var(--ok)}.procbar.ok #pbLabel,.procbar.ok b{color:var(--ok)}
.procbar.erro .pbbar i{background:var(--cut)}.procbar.erro #pbLabel{color:var(--cut)}
.procbar.mini{display:block;width:100%;padding:0 0 14px;border-bottom:1px solid var(--line)}
.procbar.mini[hidden]{display:none}
.procbar.ok #pbLabel2{color:var(--ok)}.procbar.erro #pbLabel2{color:var(--cut)}
.opts .upact .btnp:disabled{background:var(--line-strong);border-color:var(--line-strong);color:var(--muted);opacity:1;cursor:default}
.tarefa .tb{display:block;height:4px;background:var(--line);border-radius:99px;overflow:hidden}
.tarefa .tb i{display:block;height:100%;background:var(--accent);transition:width .3s}
.tarefa.ok{color:var(--ok)}.tarefa.ok .tb i{background:var(--ok)}
.tarefa.erro{color:var(--cut)}.tarefa.erro .tb i{background:var(--cut)}
#upnote{display:none}
.gear{position:relative;width:34px;height:34px;padding:0;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted)}
.gear svg{width:19px;height:19px}
.gear:hover{color:var(--accent);border-color:var(--accent)}
.gear .gdot{position:absolute;top:5px;right:5px;width:7px;height:7px;border-radius:50%;background:var(--ok);display:none}
.gear .gdot.on{display:block}.gear .gdot.falta{display:block;background:var(--warn)}
.dlg{border:1px solid var(--line-strong);border-radius:16px;background:var(--panel);color:var(--ink);padding:18px 20px;width:min(520px,calc(100vw - 32px));box-shadow:var(--shadow)}
.dlg::backdrop{background:rgba(8,6,20,.55)}
.dlghead{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.dlghead b{font-size:16px}
.dlgx{width:30px;height:30px;padding:0;border-radius:8px}
.dlg .keys>.lab{display:none}
.krow label{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;font-weight:500;margin-bottom:4px}
.krow label small{font-size:10.5px;font-weight:400;color:var(--muted)}
.krow label small.set{color:var(--ok)}
.kin{display:flex;gap:6px}
.kin input{flex:1;min-width:0;font-size:12.5px;padding:6px 9px;font-family:ui-monospace,Consolas,monospace}
.kin button{font-size:11px;padding:4px 9px;white-space:nowrap}
.keys .tsub{font-size:11px;line-height:1.45;margin-top:2px}
.edv{flex:1;min-height:0;display:flex;flex-direction:column}
.upv{flex:1;min-height:0;overflow-y:auto;padding:0 24px 24px}
.upv .mhead{padding-left:0;padding-right:0}
/* 05/12 (pedido do usuário): mesma proporção das outras etapas (vídeo | box lateral meio a meio) */
.upgrid{display:grid;grid-template-columns:minmax(360px,1fr) minmax(0,1fr);gap:20px;align-items:start}
.drop{border:1.5px dashed var(--line-strong);border-radius:16px;background:var(--sunk);min-height:320px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:32px}
.drop.over{border-color:var(--accent);background:var(--accent-bg)}
.dic{width:56px;height:56px;border-radius:16px;background:var(--accent-bg);color:var(--accent);display:flex;align-items:center;justify-content:center}
.dic svg{width:26px;height:26px}
.drop h2{font-size:17px;font-weight:600;margin:4px 0 0}
.drop p{margin:0;font-size:13px;color:var(--muted)}
.btnp{background:var(--accent);color:#fff;border-color:var(--accent);font-weight:500;padding:9px 18px;border-radius:10px}
.btnp:disabled{opacity:.45;cursor:default}
.lnk{border:0;background:transparent;color:var(--accent);font-size:12px;padding:2px 4px;text-decoration:underline}
.opts{background:var(--sunk);border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:18px}
.opts .lab{display:block;margin-bottom:6px}
.opts select{width:100%}
.opts .tsub{margin-top:6px}
.seg.full button{flex:1}
.fcard{display:flex;gap:14px;align-items:center;background:var(--sunk);border:1px solid var(--line);border-radius:14px;padding:12px;flex-wrap:wrap}
/* vídeos enviados em quadrinhos (02/12): clique num quadrinho para ajustar o enquadramento dele */
/* 05/12 (pedido do usuário): quadrinhos dos vídeos compactos (miniatura pequena ao lado do nome), para nunca cortarem embaixo */
.flist{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,260px));gap:8px}
.flist .fcard{display:flex;flex-direction:row;align-items:center;gap:8px;padding:6px;cursor:pointer;position:relative;flex-wrap:nowrap;border-radius:10px}
.flist .fcard>div:nth-child(2){flex:1}
.flist .fcard .fmove{position:absolute;right:4px;top:4px}
.flist .fcard.sel{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-bg)}
.flist .fthumb{width:84px;aspect-ratio:16/9;padding:0;background:#0d0b1c;border-radius:6px;font-size:9px}
.flist .fthumb img{object-fit:contain}
.flist .fname{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.flist .fmeta{font-size:11px;margin-top:0}
.fparte{font-size:10.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--accent)}
/* setas de ordem embaixo de cada quadrinho (upload e Cortes) */
.fmove{display:flex;gap:6px;margin-top:2px}
.fmove button{flex:1;height:26px;padding:0;font-size:13px;border-radius:7px}
.fmove button:disabled{opacity:.35}
/* editor de enquadramento */
.enq{margin:0 0 14px;background:var(--sunk);border:1px solid var(--line);border-radius:14px;padding:14px;display:grid;grid-template-columns:auto minmax(220px,1fr);gap:16px;align-items:start}
/* etapa 1, vídeo horizontal: quadro na largura toda e controles numa faixa embaixo (texto à esquerda, zoom e botões à direita) */
.enq.empilha{grid-template-columns:1fr;gap:14px;margin-bottom:22px}
.enq.empilha .enqside{display:grid;grid-template-columns:1fr minmax(260px,1fr);gap:4px 24px;align-items:start}
.enq.empilha .enqside>.enqtop,.enq.empilha .enqside>h3,.enq.empilha .enqside>.tsub{grid-column:1}
.enq.empilha .enqside>.enqrow,.enq.empilha .enqside>.enqbtns{grid-column:2}
.enq.empilha .enqside>.enqrow{grid-row:1/3;margin:0;align-self:center}
.enq.empilha .enqside>.enqbtns{grid-row:3;margin-top:0}
.enq.empilha .enqside .tsub{margin-bottom:0}
.enq.empilha .enqside>.enqaplicar{grid-column:2;grid-row:4;margin-top:10px}
.enq.empilha .enqside>.enqtrocar{grid-column:1;grid-row:4;justify-self:start;align-self:end;margin-top:10px}
.enq:not(.empilha) .enqside>.enqtrocar{display:block;margin-top:10px}
.enqaplicar.feito{background:var(--ok);border-color:var(--ok);color:#06140c}
/* linha do tempo do editor de enquadramento: mesmo visual da prévia, faixa com a tira de quadros do vídeo */
.enqcol{max-width:100%}
.enq.empilha .enqcol{justify-self:center}
.enqtl{margin-top:4px;padding-top:50px}
.enqtl .tl{height:46px;overflow:hidden}
.enqtl .tneedle{top:36px}
.enqfr{position:absolute;top:0;bottom:0;background-size:cover;background-position:center;border-right:1px solid var(--panel)}
.enqtl .tl.carregando{animation:enqpulsa 1.2s ease-in-out infinite}
@keyframes enqpulsa{50%{opacity:.45}}
.enqstage{position:relative;overflow:hidden;border-radius:8px;background:#000;cursor:grab;touch-action:none;user-select:none}
.enqstage.arrasta{cursor:grabbing}
.enqstage video,.enqstage img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 50%;pointer-events:none}
.enqstage .grade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(to right,transparent 33.2%,rgba(255,255,255,.35) 33.3%,transparent 33.5%,transparent 66.5%,rgba(255,255,255,.35) 66.6%,transparent 66.8%),linear-gradient(to bottom,transparent 33.2%,rgba(255,255,255,.35) 33.3%,transparent 33.5%,transparent 66.5%,rgba(255,255,255,.35) 66.6%,transparent 66.8%)}
.enqside .lab{display:block;margin-bottom:4px}
.enqside h3{margin:0 0 2px;font-size:15px;font-weight:600}
.enqside .tsub{margin:2px 0 12px}
.enqrow{display:flex;align-items:center;gap:8px;margin:8px 0;font-size:12px;color:var(--muted)}
.enqrow input[type=range]{flex:1;accent-color:var(--accent)}
.enqrow b{min-width:44px;text-align:right;color:var(--ink);font-variant-numeric:tabular-nums}
.enqbtns{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.enqbtns button{font-size:12px;padding:6px 10px}
/* situação do enquadramento: no topo do painel, acima de "Enquadramento" */
.enqtop{display:flex;align-items:baseline;gap:6px 12px;flex-wrap:wrap;margin-bottom:4px}
.enqside .enqtop .lab{display:inline;margin:0;font-size:12px}
.enqmsg{font-size:12px;font-weight:600;color:var(--muted)}
.enqmsg:not(:empty)::before{content:"·";margin-right:12px;color:var(--faint)}
.enqmsg:empty{display:none}
.enqmsg.ok{color:var(--ok)}
@keyframes piscaQ{0%{box-shadow:0 0 0 0 var(--ok)}40%{box-shadow:0 0 0 3px var(--ok)}100%{box-shadow:0 0 0 0 transparent}}
.flist .fcard.pisca{animation:piscaQ 1.2s ease-out}
.fltools{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:8px}
/* Cortes: ordem das partes (quando o vídeo foi gravado em mais de um arquivo) */
.partes{margin-bottom:10px;max-height:40vh;overflow-y:auto}
.vside .partes{display:block;margin:0;max-height:none;flex:1;min-width:0}
.vside .partes .lab{display:block;margin:0}
/* partes em quadrinhos nos Cortes (arrastar para reordenar) */
/* quadrinhos compactos na horizontal: miniatura à esquerda, texto e setas à direita; até 2 linhas, depois rolagem */
.ptiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:6px;max-height:142px;overflow-y:auto;padding-right:2px}
.vside .ptiles{grid-template-columns:repeat(5,minmax(0,1fr))}
.ptile{display:grid;grid-template-columns:38px minmax(0,1fr);grid-template-rows:auto auto auto;column-gap:7px;align-items:center;padding:5px 6px;border:1px solid var(--line);border-radius:9px;background:var(--panel);font-size:11px;cursor:grab;user-select:none;min-height:64px}
.ptile .pth{grid-row:1/4;width:38px;height:54px;border-radius:5px;background:#0d0b1c;overflow:hidden}
.ptile .pth img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.ptile b{color:var(--accent);font-size:10px;letter-spacing:.04em;line-height:1.2}
.ptile span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink);line-height:1.25}
.ptile small{display:none}
.ptile .pmv{display:flex;gap:4px}
.ptile .pmv button{flex:1;height:19px;padding:0;font-size:11px;border-radius:5px}
.ptile .pmv button:disabled{opacity:.3}
.ptile.arrastando,.flist .fcard.arrastando{opacity:.4}
.ptile.alvo,.flist .fcard.alvo{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-bg)}
.flist .fcard[draggable=true]{cursor:grab}
/* barra embaixo do texto (vertical): partes à esquerda, Concluir cortes à direita */
.vside .cutcard{flex-wrap:nowrap!important;align-items:center}
.vside .cutcard .partes{flex:1;min-width:0}
.vside .cutcard #valida{margin-left:auto!important;align-self:center}
.ptag{display:inline-block;font-size:10.5px;font-weight:600;letter-spacing:.04em;padding:1px 7px;border-radius:99px;background:var(--accent-bg);color:var(--accent);margin-right:6px;vertical-align:1px}
.fthumb{width:160px;max-width:100%;aspect-ratio:16/9;border-radius:8px;background:#16142c;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;color:#8d8aa8;font-size:11px;text-align:center;padding:4px}
.fthumb img{width:100%;height:100%;object-fit:cover}
.fname{font-weight:600;font-size:14px;overflow-wrap:anywhere}
.fmeta{font-size:12px;color:var(--muted);margin-top:3px}
.proc{list-style:none;margin:16px 0 0;padding:0;display:flex;flex-direction:column;gap:12px}
.proc li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:4px 10px;align-items:center;font-size:13px}
.proc .pd{width:22px;height:22px;border-radius:50%;border:1px solid var(--line-strong);display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--muted)}
.proc li.run .pd{border-color:var(--accent);color:var(--accent)}
.proc li.ok .pd{border-color:var(--ok);color:var(--ok)}
.proc li small{color:var(--muted);font-size:11px}
.proc .bar{grid-column:2/4;height:4px;border-radius:99px;background:var(--line);overflow:hidden}
.proc .bar i{display:block;height:100%;width:0;background:var(--accent);transition:width .25s}
.proc li.ok .bar i{background:var(--ok)}
.upnote{font-size:11.5px;color:var(--muted);margin-top:14px}
.upact{margin-top:14px;display:flex;justify-content:flex-end;gap:10px;align-items:center}
.stepper li[role=button]{cursor:pointer}
.stepper li.lock{opacity:.5;cursor:default}
.mocats{display:flex;flex-direction:column;gap:2px;margin:4px 0 0 19px;padding-left:8px;border-left:1px solid var(--line-strong);min-width:0}
.mocats[hidden]{display:none}
.mocats button{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;font-size:12.5px;padding:5px 7px;border:0;border-radius:8px;background:none;color:var(--muted);cursor:pointer;white-space:normal;line-height:1.25;min-width:0}
.mocats button small{font-size:11px;opacity:.7}
.mocats button:hover{background:var(--sunk);color:var(--ink)}
.mocats button.on{background:var(--accent-bg);color:var(--ink);font-weight:600}
.motop b span{font-weight:500;color:var(--muted)}
.moth[hidden]{display:none!important}
@keyframes moPisca{0%{box-shadow:0 0 0 0 var(--accent)}35%{box-shadow:0 0 0 3px var(--accent)}100%{box-shadow:0 0 0 0 transparent}}
.motpl.mo-pisca{animation:moPisca .9s ease-out}
.okline.wait{color:var(--muted)}
.stage>img.pres{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.prev video{width:100%;height:100%;object-fit:contain;background:#000}
.insov{position:absolute;inset:0;z-index:2;background:#000}
.insov video,.insov img{width:100%;height:100%;object-fit:cover;display:block}
.ytov{position:absolute;inset:0;z-index:2;background:#000}
.ytov .ytbox,.ytov iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}
.ytov .ytclick{position:absolute;inset:0;cursor:pointer}
.modo-cortes .ytov,.modo-validacao .ytov{display:none!important}
/* no Motion os inserts aparecem no preview, mas não pegam o clique (fica para o gizmo / seleção dos motions) */
.modo-motion .insov,.modo-motion .ytov,.modo-motion .ytov .ytclick{pointer-events:none}
iframe.ytsolto{width:100%;height:100%;border:0;display:block}
.th .ytcc{position:absolute;left:5px;top:5px;font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;background:#ef4444;color:#fff}
.th img{width:100%;height:100%;object-fit:cover;display:block}
.ytmsg{font-size:11px;color:var(--muted);padding:8px;text-align:center}
.ytini{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;font-size:11.5px;color:var(--muted)}
.ytini input{width:58px;font-size:12px;padding:2px 6px}
.ytini button{font-size:11px;padding:2px 7px}
.ytini a{color:var(--accent);text-decoration:none}
.selbusca .buscayt{margin-left:4px}
.tl{cursor:pointer}
@media (max-width:900px){.upgrid{grid-template-columns:1fr}}
.mock{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:var(--display);font-size:15px;text-transform:uppercase;letter-spacing:.05em;text-align:center;padding:6px}
.exemplo{font-size:10px;padding:0 5px;border-radius:4px;background:var(--warn-bg);color:var(--warn);margin-left:4px;vertical-align:1px;font-weight:400}
.title{font-family:var(--display);font-size:22px;line-height:1.05;text-transform:uppercase;letter-spacing:.02em;margin:0;text-wrap:balance}
.sub{font-size:13px;color:var(--muted);margin-top:4px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
.stat{background:var(--sunk);border-radius:8px;padding:10px 12px}
.stat small{display:block;font-size:12px;color:var(--muted)}
.stats{gap:6px;grid-template-columns:1fr 1fr 1.5fr}
.sw{display:flex;align-items:center;gap:8px;margin-top:0;padding:4px 8px 4px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);cursor:pointer;position:relative}
.swt{flex:1;min-width:0}
.swt b{display:block;font-size:11.5px;font-weight:600;line-height:1.2;white-space:nowrap}
.swt small{display:block;font-size:10px;color:var(--muted);line-height:1.2}
.knob{transform:scale(.85)}
.sw input{position:absolute;opacity:0;width:1px;height:1px}
.knob{width:38px;height:22px;border-radius:99px;background:var(--line-strong);position:relative;flex:none;transition:background .15s}
.knob::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.25)}
.sw input:checked+.knob{background:var(--accent)}
.sw input:checked+.knob::after{transform:translateX(16px)}
.sw input:focus-visible+.knob{outline:2px solid var(--accent);outline-offset:2px}
.sw:has(input:not(:checked)) .swt b{color:var(--muted)}
.stat{background:var(--panel);border:1px solid var(--line);padding:4px 9px;display:flex;align-self:stretch;align-items:baseline;justify-content:space-between;gap:6px}
.stat small{font-size:11px}
.stat b{font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
.field{display:flex;flex-direction:column;gap:6px;margin-top:14px;font-size:12px;color:var(--muted)}
.export{width:100%;margin-top:14px;background:var(--accent);color:#fff;border-color:var(--accent);font-weight:500;padding:11px;border-radius:10px}
.export:hover{opacity:.9}

.right{display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.rhead{display:grid;grid-template-columns:28px var(--vcol) minmax(0,1fr);background:var(--sunk);border-bottom:1px solid var(--line-strong)}
.rhead div{font-size:11px;font-weight:600;letter-spacing:.14em;padding:11px 14px;color:var(--muted)}
.rhead div:nth-child(2){border-right:1px solid var(--line-strong);border-left:1px solid var(--line)}
.rot{flex:1;min-height:0;overflow-y:auto}
.foot{background:var(--sunk);border-top:1px solid var(--line-strong);padding:11px 16px;font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;font-variant-numeric:tabular-nums}

.row{display:grid;grid-template-columns:28px var(--vcol) minmax(0,1fr);border-bottom:1px solid var(--line)}
.gut{position:relative}
.vc{padding:10px 12px;border-right:1px solid var(--line-strong);border-left:1px solid var(--line);min-width:0}
.ac{padding:10px 16px;cursor:pointer;font-size:14px;line-height:1.7;position:relative}
/* quebra manual de bloco: lápis no canto superior direito da fala (só nos Cortes) */
.lapis{position:absolute;top:8px;right:10px;width:26px;height:26px;padding:0;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;color:var(--muted);opacity:.55}
.lapis svg{width:14px;height:14px}
.row:hover .lapis{opacity:1}
.lapis:hover{color:var(--accent);border-color:var(--accent)}
.modo-validacao .lapis,.modo-edicao .lapis,.modo-validacao .qhint,.modo-edicao .qhint{display:none}
/* o texto de toda fala para antes do lápis (a margem é da fala inteira, não só da última linha) */
.modo-cortes .ac{padding-right:46px}
.qhint{display:none}
.row.quebrando .ac{background:color-mix(in srgb,var(--warn) 14%,transparent);box-shadow:inset 3px 0 0 var(--warn)}
.row.quebrando .lapis{opacity:1;color:#fff;background:var(--warn);border-color:var(--warn)}
.row.quebrando .qhint{display:flex;align-items:center;gap:10px;margin-top:6px;font-size:12px;font-weight:600;color:var(--warn)}
.row.quebrando .qhint button{font-size:11.5px;padding:3px 10px}
.row.quebrando .tx .w{cursor:col-resize}
.row.quebrando .tx .w:hover{background:color-mix(in srgb,var(--warn) 30%,transparent);color:var(--ink);box-shadow:-3px 0 0 var(--warn)}
.ac:hover{background:var(--bg)}
.row.cut .ac{background:var(--cortado-bg)}
.row.cut .tx{text-decoration:line-through;color:var(--cortado-tx)}
.row.cut .vc{opacity:.45}
.tag{font-size:11px;padding:2px 8px;border-radius:6px;margin-left:8px;white-space:nowrap;vertical-align:1px}
.tag.danger{background:transparent;color:var(--cortado-ac);border:1px solid var(--cortado-ac)}
.tag.warning{background:var(--warn-bg);color:var(--warn)}
.chip{display:flex;align-items:center;gap:7px;width:100%;font-size:13px;padding:6px 10px;text-align:left}
.chip .car{margin-left:auto;color:var(--faint);font-size:10px}
.menu{margin-top:4px;border:1px solid var(--line-strong);border-radius:7px;background:var(--panel);overflow:hidden}
.menu button{display:block;width:100%;border:0;border-radius:0;text-align:left;font-size:13px;padding:8px 10px}
.menu button:hover{background:var(--accent-bg);color:var(--accent)}
.th{aspect-ratio:16/9;max-width:100%;border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;background:var(--sunk)}
.th img{width:100%;height:100%;object-fit:cover;display:block}
.th .badge{position:absolute;right:5px;bottom:5px;font-size:10px;padding:1px 6px;border-radius:4px;background:var(--panel)}
.cap{font-size:11px;color:var(--muted);margin-top:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qrow{display:flex;gap:5px;margin:6px 0 0}
.qrow input{flex:1;min-width:0;font-size:12px;padding:3px 7px}
.qrow button{font-size:12px;padding:3px 8px;white-space:nowrap}
.lsel{display:flex;align-items:center;gap:6px;margin-top:6px}
.lsel select{flex:1;min-width:0;font-size:13px;padding:5px 8px}
.lth{display:none;width:48px;height:27px;border-radius:4px;overflow:hidden;background:#000;flex:none;cursor:pointer}
.lth.has{display:block}
.lth img{width:100%;height:100%;object-fit:cover;display:block}
.lth .mock{font-size:0}
.sug{font-size:12px;color:var(--accent);margin-top:6px;line-height:1.4}
.sug button{font-size:11px;padding:0 7px;margin-left:4px;color:var(--accent);border-color:var(--accent)}
.tile{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px}
.tile .cam{width:22px;height:15px;border:2px solid currentColor;border-radius:3px;position:relative}
.tile .cam::after{content:"";position:absolute;right:-8px;top:2px;border-right:6px solid currentColor;border-top:4px solid transparent;border-bottom:4px solid transparent}

.band{display:grid;grid-template-columns:28px minmax(0,1fr);background:var(--band);border-top:1px solid var(--line-strong);border-bottom:1px solid var(--line-strong)}
.bi{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 16px 8px 12px;flex-wrap:wrap}
.nm{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.12em;padding:0 5px;border-radius:4px;outline:none}
.nm:focus{background:var(--panel);box-shadow:0 0 0 2px var(--accent)}
.bt{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.bt input{width:58px;font-size:12px;padding:2px 6px}
.bt .over{color:var(--warn);font-weight:600}
.mini{width:13px;height:13px;padding:0;border-radius:50%;font-size:10px;line-height:1;display:flex;align-items:center;justify-content:center;background:var(--panel)}
.gut .tes{position:absolute;left:3px;top:50%;transform:translateY(-50%);width:22px;height:22px;padding:0;border-radius:6px;display:flex;align-items:center;justify-content:center;background:transparent;border:1px solid transparent;color:var(--faint)}
.gut .tes svg{width:14px;height:14px}
.row:hover .tes{border-color:var(--line-strong);color:var(--muted)}
.gut .tes:hover{border-color:var(--cortado-ac);color:var(--ink);background:var(--cortado-bg)}
.row.cut .tes{color:var(--cortado-ac);border-color:var(--cortado-ac);background:var(--cortado-bg)}
.modo-edicao .tes{display:none}
/* ---- etapa Validação: texto já cortado (como nos Inserts), uma coluna só (como nos Cortes) e as diferenças com o roteiro ---- */
.modo-cortes .val-only,.modo-edicao .val-only,.modo-validacao .cut-only,.modo-validacao .ed-only{display:none!important}
.modo-validacao .vc,.modo-validacao .tes,.modo-validacao .resp,.modo-validacao .row.cut,.modo-validacao .band.vazio,.modo-validacao .tag,.modo-validacao .tx .w.wc,.modo-validacao .prevcap{display:none}
.modo-validacao .row,.modo-validacao .rhead{grid-template-columns:28px minmax(0,1fr)}
.modo-validacao .rhead div:nth-child(2){display:none}
.modo-validacao .ac{padding-left:20px;cursor:default}
.modo-validacao .ac:hover{background:transparent}
.modo-validacao .tx .w{cursor:inherit}
.modo-validacao .tx .w:hover{background:transparent;color:inherit}
.expandido.modo-validacao .left .prev{width:min(100%,calc(clamp(240px,calc(100vh - 720px),60vh)*16/9))}
/* ---- etapa Motion (05/12): roteiro como na Validação (texto já cortado, uma coluna) + motions ---- */
.modo-cortes .mo-only,.modo-validacao .mo-only,.modo-edicao .mo-only{display:none!important}
.modo-motion .cut-only,.modo-motion .val-only,.modo-motion .ed-only{display:none!important}
.modo-motion .vc,.modo-motion .tes,.modo-motion .resp,.modo-motion .row.cut,.modo-motion .band.vazio,.modo-motion .tag,.modo-motion .tx .w.wc,.modo-motion .prevcap,.modo-motion .lapis,.modo-motion .qhint{display:none!important}
.modo-motion .row,.modo-motion .rhead{grid-template-columns:28px minmax(0,1fr)}
.modo-motion .rhead div:nth-child(2){display:none}
.modo-motion .ac{padding-left:20px}
.modo-motion .ac:hover{background:color-mix(in srgb,var(--ok) 5%,transparent)}
.modo-motion .tx,.modo-motion .tx .w{cursor:text}
.modo-motion .ac{cursor:pointer}
/* 05/12: palavras marcadas para virar motion e o painel da fala marcada */
.modo-motion .tx .w.wmo{background:color-mix(in srgb,var(--ok) 34%,transparent);color:var(--ink);border-radius:3px;box-shadow:0 0 0 1px color-mix(in srgb,var(--ok) 55%,transparent)}
.modo-motion .row.mo-sel{background:color-mix(in srgb,var(--ok) 7%,transparent);box-shadow:inset 3px 0 0 var(--ok)}
.mped{margin-top:8px;border:1px solid color-mix(in srgb,var(--ok) 55%,transparent);border-radius:10px;padding:8px 10px;background:var(--sunk);font-size:12px;color:var(--muted);display:grid;gap:6px;cursor:default}
.mped .mpt{color:var(--ok);font-weight:600}
.mped .mpt q{color:var(--ink);font-weight:400;font-style:italic}
.mped .mpc{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.mped label{display:flex;gap:6px;align-items:center}
.mped input{width:74px;font-size:12.5px;padding:3px 7px;background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:7px}
.mped select{font-size:12px;padding:3px 7px;background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:7px}
.mped .mpx{font-size:11.5px}
.mped .rm,.mped .ver,.mped .ja{font-size:11.5px;padding:3px 10px;color:var(--muted)}
.mped .ver{margin-left:auto}
.mped .ja{border-color:var(--ok);color:var(--ok)}
.molane .mo.ped{background:transparent;border:1.5px dashed var(--accent);color:var(--accent)}
.modo-motion .tx .w:hover{background:color-mix(in srgb,var(--ok) 22%,transparent);color:var(--ink);border-radius:3px}
.modo-motion .row.mo-alvo{background:color-mix(in srgb,var(--ok) 10%,transparent);box-shadow:inset 3px 0 0 var(--ok)}
.moov{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none}
/* gizmo do motion no preview (05/12): caixa para arrastar + 4 cantos para redimensionar */
.mogiz{position:absolute;inset:0;z-index:4;pointer-events:none}
.mogiz .gbox{position:absolute;border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.25);border-radius:3px;cursor:move;pointer-events:auto;touch-action:none}
.mogiz .gbox:hover{background:rgba(255,255,255,.06)}
.mogiz .gh{position:absolute;width:12px;height:12px;background:#fff;border:2px solid var(--accent);border-radius:3px;pointer-events:auto;touch-action:none}
.mogiz .gh.nw{left:-7px;top:-7px;cursor:nwse-resize}.mogiz .gh.se{right:-7px;bottom:-7px;cursor:nwse-resize}
.mogiz .gh.ne{right:-7px;top:-7px;cursor:nesw-resize}.mogiz .gh.sw{left:-7px;bottom:-7px;cursor:nesw-resize}
.mogiz .gtag{position:absolute;left:-1px;top:-24px;font-size:11px;font-weight:600;background:var(--accent);color:#fff;border-radius:5px;padding:2px 8px;white-space:nowrap;pointer-events:auto;display:flex;gap:8px;align-items:center}
.mogiz .gtag button{all:unset;cursor:pointer;opacity:.85;font-weight:500}
.mogiz .gtag button:hover{opacity:1;text-decoration:underline}
.modo-motion .prev.mo-hover{cursor:pointer}
.motpl .motop{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.motpl .motop b{font-size:13px;font-weight:600}
.motpl .motop small{font-size:11.5px;color:var(--muted)}
.moestilos{display:flex;gap:6px;flex-wrap:wrap}
.moestilos button{font-size:11.5px;padding:2px 11px;border-radius:99px}
.moestilos button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.mosom{font-size:11.5px;padding:2px 11px;border-radius:99px;color:var(--muted)}
.mosom.on{border-color:var(--accent);color:var(--ink)}
.medit .msom{display:flex;align-items:center;gap:6px;align-self:end;padding-bottom:6px;white-space:nowrap}
/* 7 templates numa linha só, sem rolagem: o cartão fica baixo como o das outras etapas */
.mogrid{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(96px,104px);gap:6px;overflow-x:auto;scrollbar-width:thin}
.moth span{padding:3px 7px!important}
.moth span small{display:none}
/* coluna da direita: gerar com a IA + exportar, embaixo do roteiro (o roteiro fica um pouco mais baixo) */
.modir{border-top:1px solid var(--line);background:var(--sunk);padding:12px 14px;display:flex;flex-direction:column;gap:8px;flex:none}
.modir .mobtns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.modir .mobtns .export{margin:0;width:100%;padding:11px 14px}
.modir .mogerar{background:var(--ok);border-color:var(--ok);color:#0b2a1e}
.modir .mogerar:disabled{background:var(--line-strong);border-color:var(--line-strong);color:var(--muted);cursor:default}
.modir .bancobox{margin:0;display:flex;gap:10px;align-items:center}
.modir .bancobox button{width:auto;white-space:nowrap;padding:6px 12px;font-size:12px}
.modir .bancobox .sub{margin:0}
.modir .sub:empty{display:none}
.modir .sub{font-size:11.5px;line-height:1.4}
.modir .mobar{margin:0}
.moth{border:1px solid var(--line-strong);border-radius:9px;overflow:hidden;cursor:pointer;background:var(--panel);padding:0;text-align:left;display:flex;flex-direction:column}
.moth:hover{border-color:var(--accent)}
.moth.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
.moth canvas{display:block;width:100%;aspect-ratio:16/9;background:#16142c}
.moth span{font-size:11px;padding:5px 8px;display:flex;flex-direction:column;line-height:1.35;color:var(--muted)}
.moth span b{color:var(--ink);font-weight:500}
.mobar{margin-bottom:10px}
.mtag{display:inline-flex;align-items:center;gap:5px;font-size:11px;background:var(--ok-bg);color:var(--ok);border:1px solid transparent;border-radius:6px;padding:0 8px;margin-left:6px;font-weight:600;vertical-align:1px;cursor:pointer;line-height:20px}
.mtag:hover,.mtag.on{border-color:var(--ok)}
.msug{display:flex;align-items:center;gap:8px;margin-top:4px;font-size:12px;color:var(--ok);flex-wrap:wrap}
.msug button{font-size:11px;padding:1px 9px;border-radius:99px;border-color:var(--ok);color:var(--ok);background:transparent}
.msug button.no{border-color:var(--line-strong);color:var(--muted)}
.medit{margin-top:8px;border:1px solid var(--accent);border-radius:10px;padding:10px 12px;background:var(--sunk);font-size:12px;color:var(--muted);display:grid;gap:8px;cursor:default}
.medit .eh{display:flex;justify-content:space-between;gap:10px;color:var(--ink);font-weight:600;font-size:12.5px}
.medit .eh span:last-child{font-weight:400;color:var(--muted)}
.medit label{display:grid;gap:3px}
.medit input,.medit textarea,.medit select{font-family:var(--ui);font-size:13px;background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:7px;padding:5px 8px;resize:vertical}
.medit .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
.medit .acts{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}
.medit .acts button{font-size:12px;padding:4px 10px}
.medit .acts .rm{color:var(--cut)}
/* 05/12 (pedido do usuário): no Motion o foco é a faixa dos motions — ela fica alta e a do vídeo, fina (proporção invertida) */
.modo-motion .tline .tl{margin-top:62px;height:16px}
.molane{position:absolute;left:0;right:0;top:-58px;height:48px;border-radius:6px;background:var(--line)}
.molane .mo{position:absolute;top:3px;bottom:3px;border-radius:5px;background:var(--ok);color:#0b2a1e;font-size:11.5px;font-weight:600;padding:0 8px;display:flex;align-items:center;white-space:nowrap;overflow:hidden;cursor:pointer;border:1px solid transparent;min-width:6px}
.molane .mo.sug{background:transparent;border:1.5px dashed var(--ok);color:var(--ok)}
.molane .mo.on{box-shadow:0 0 0 2px var(--ink)}
/* alças de duração do motion selecionado (05/12) */
.molane .mo.alcas{overflow:visible;padding:0 14px;z-index:2}
.molane .mo .mh{position:absolute;top:-2px;bottom:-2px;width:10px;background:#fff;border:2px solid var(--accent);border-radius:4px;cursor:ew-resize;touch-action:none}
.molane .mo .mh::after{content:'';position:absolute;left:2px;right:2px;top:35%;bottom:35%;border-left:1.5px solid var(--accent);border-right:1.5px solid var(--accent)}
.molane .mo .mh.e{left:-6px}.molane .mo .mh.d{right:-6px}
.molane .mo.arrastando{opacity:.9;box-shadow:0 0 0 2px var(--accent)}
/* 05/12 noite (pedido do usuário): faixa dos INSERTS, como a do Motion — nos Inserts ela é a faixa alta (vídeo fino
   embaixo); no Motion vira a faixa do meio, mais baixa, e a dos motions fica por cima, em evidência */
.modo-edicao .tline .tl{margin-top:62px;height:16px}
.modo-motion .tline .tl{margin-top:100px}
.modo-motion .molane{top:-96px}
.inslane{position:absolute;left:0;right:0;top:-58px;height:48px;border-radius:6px;background:var(--line)}
.modo-motion .inslane{top:-42px;height:32px}
.modo-motion .inslane .ib,.modo-motion .inslane .ib.yt{background:color-mix(in srgb,var(--ok) 28%,var(--line-strong));color:var(--ink);font-size:10.5px;font-weight:500}
.inslane .ib{position:absolute;top:3px;bottom:3px;border-radius:5px;background:color-mix(in srgb,var(--ok) 72%,#ffffff);color:#0b2a1e;font-size:11.5px;font-weight:600;padding:0 8px;display:flex;align-items:center;white-space:nowrap;overflow:hidden;cursor:grab;border:1px solid transparent;min-width:6px;touch-action:none}
.inslane .ib.yt{background:color-mix(in srgb,#ff5a5a 62%,#ffffff);color:#3a0b0b}
.inslane .ib.on{box-shadow:0 0 0 2px var(--ink)}
.inslane .ib.alcas{overflow:visible;padding:0 14px;z-index:2}
.inslane .ib .mh{position:absolute;top:-2px;bottom:-2px;width:10px;background:#fff;border:2px solid var(--accent);border-radius:4px;cursor:ew-resize;touch-action:none}
.inslane .ib .mh::after{content:'';position:absolute;left:2px;right:2px;top:35%;bottom:35%;border-left:1.5px solid var(--accent);border-right:1.5px solid var(--accent)}
.inslane .ib .mh.e{left:-6px}.inslane .ib .mh.d{right:-6px}
.inslane .ib.arrastando{opacity:.9;box-shadow:0 0 0 2px var(--accent);cursor:grabbing}
.inslane .ib span{overflow:hidden;text-overflow:ellipsis}
.molane .lb{position:absolute;left:0;top:-15px;font-size:9.5px;color:var(--muted);letter-spacing:.06em;text-transform:uppercase;pointer-events:none}
.tx .w.wdiv{background:var(--warn-bg);color:var(--warn);border-radius:3px;box-shadow:0 0 0 1px var(--warn-bg)}
.cmpbox{margin-top:8px;border:1px solid color-mix(in srgb,var(--warn) 45%,transparent);background:var(--warn-bg);border-radius:8px;padding:7px 10px;font-size:12.5px;line-height:1.45;color:var(--ink)}
.cmpbox b{color:var(--warn);font-weight:600;font-size:11px;letter-spacing:.04em;text-transform:uppercase;margin-right:6px}
.cmpbox q{font-style:italic}
.cmpbox small{display:block;color:var(--muted);font-size:11.5px;margin-top:2px}
.cmpmiss{margin:6px 12px 6px 48px;border:1.5px dashed var(--warn);border-radius:10px;padding:9px 12px;font-size:13px;line-height:1.45;background:color-mix(in srgb,var(--warn-bg) 60%,transparent)}
.cmpmiss b{display:block;color:var(--warn);font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;margin-bottom:2px}
.cmpmiss small{display:block;color:var(--muted);font-size:11.5px;margin-top:3px}
.valcard .valtop{margin:0 0 14px}
/* 05/12 (pedido do usuário): roteiro para comparar e resumo + "Ir para os inserts" lado a lado, para o cartão ficar baixo
   e o preview manter o tamanho das outras etapas (o ajustaPrev encolhe o vídeo quando a coluna não cabe) */
#view-ed:not(.vertical) .valcard{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(220px,1fr);column-gap:16px;row-gap:10px;align-items:start}
#view-ed:not(.vertical) .valcard .valtop{margin:0;grid-column:1;grid-row:1/3;padding:10px 12px}
#view-ed:not(.vertical) .valcard .valtop textarea{min-height:52px;height:52px;margin-top:6px}
#view-ed:not(.vertical) .valcard .valtop .vtact{margin-top:6px}
#view-ed:not(.vertical) .valcard .valsum{grid-column:2;grid-row:1}
#view-ed:not(.vertical) .valcard #conferir{grid-column:2;grid-row:2;align-self:end;margin-top:0!important}
/* com a caixa de colar o roteiro aberta, o cartão ocupa o espaço que sobra embaixo e o texto do roteiro cresce junto */
#view-ed.modo-validacao:not(.vertical) .left>.valcard:has(textarea){flex:1 1 auto;align-items:stretch;grid-template-rows:auto minmax(0,1fr)}
#view-ed .left.medindo>.card{flex:none!important}
#view-ed:not(.vertical) .valcard:has(textarea) .valtop{display:flex;flex-direction:column;min-height:0}
#view-ed:not(.vertical) .valcard:has(textarea) .valtop textarea{flex:1 1 auto;height:auto;min-height:52px}
#view-ed:not(.vertical) .valcard:not(:has(.valtop)) .valsum,#view-ed:not(.vertical) .valcard:not(:has(.valtop)) #conferir{grid-column:1/-1}
.valtop{margin:12px 12px 6px;border:1px solid var(--line-strong);border-radius:12px;padding:12px 14px;background:var(--sunk);font-size:13px}
.valtop textarea{width:100%;margin-top:8px;font-size:12.5px;min-height:90px;resize:vertical}
.valtop .vtact{display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap}
.valtop .vtst{font-size:12px;color:var(--muted)}
.valtop .ok{color:var(--ok);font-weight:600}
.valtop.soltavel{border-style:dashed;transition:border-color .15s,background .15s}
.valtop.over{border-color:var(--accent);background:var(--accent-bg)}
.vbar{margin:-2px 0 12px}
.vbarl{display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;margin-bottom:6px}
.vbarl b{font-variant-numeric:tabular-nums}
.vbart{height:8px;border-radius:99px;background:var(--line);overflow:hidden}
.vbart i{display:block;height:100%;width:0;border-radius:99px;background:var(--accent);transition:width .35s ease}
.valsum .csg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}
.valsum .csg span{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:6px 8px;font-size:11px;color:var(--muted);text-align:center}
.valsum .csg b{display:block;font-size:16px;color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
.valsum .vnote{font-size:11.5px;color:var(--muted);margin-top:8px;line-height:1.4}
.rotin{margin-top:16px;background:var(--sunk);border:1.5px dashed var(--line-strong);border-radius:16px;padding:16px;transition:border-color .15s,background .15s}
.rotin .lab{display:block;margin-bottom:8px}
/* botões do upload no fim da coluna de opções (direita), largos; só aparecem depois de escolher os vídeos */
.upv:has(#drop:not([hidden])) .upact{display:none}
.vteste{border:1px dashed var(--line-strong);border-radius:10px;padding:10px 12px}
.vteste .vtrow{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:6px 0 4px}
.vteste #vtBtn{font-weight:600;padding:7px 16px;border-radius:9px;border:1px solid var(--accent);color:var(--accent);background:var(--accent-bg)}
.vteste #vtBtn:disabled{opacity:.45;cursor:default}
.opts .upact{flex-direction:column;align-items:stretch;margin-top:0;padding-top:14px;border-top:1px solid var(--line);gap:8px}
.opts .upact .btnp{padding:14px 18px;font-size:16px;font-weight:600;border-radius:12px}
.opts .upact>button:not(.btnp){padding:9px 14px}
.opts .rotin{margin-top:0;padding:12px;border-radius:12px}
.opts .rotin textarea{min-height:90px}
.rotin.over{border-color:var(--accent);background:var(--accent-bg)}
.rotin .tsub{font-size:11.5px;color:var(--muted);margin-top:6px}
.rotin textarea{width:100%;font-size:12.5px;min-height:110px;resize:vertical;font-family:var(--ui)}
.rotin textarea,.valtop textarea{background:var(--panel);color:var(--ink);border:1px solid var(--line-strong);border-radius:8px;padding:8px 10px;font-family:var(--ui);line-height:1.45}
.rotin textarea:focus,.valtop textarea:focus{outline:none;border-color:var(--accent)}
.rotact{display:flex;align-items:center;gap:8px;margin-top:6px}
.rotact button{font-size:12px;padding:5px 10px}
.rotact .tsub{margin:0}
.minus{position:absolute;left:7px;top:50%;transform:translateY(-50%);color:var(--faint);border-color:var(--line-strong)}
.minus:hover{color:var(--muted);border-color:var(--muted)}
.plus{position:absolute;left:7px;top:0;transform:translateY(-50%);z-index:2}
/* + entre as falas e − dos blocos: só no modo "Editar blocos" (o grid ganha um tom do acento) */
.plus,.minus{display:none}
.rot.editando .minus{display:flex}
.rot.editando .gut .tes{display:none}
.rot.editando .plus{display:flex;left:2px;width:24px;height:24px;font-size:16px;font-weight:600;color:var(--accent);border:1.5px solid var(--accent);background:var(--panel);box-shadow:0 1px 4px rgba(0,0,0,.25)}
.rot.editando .plus:hover,.rot.editando .plus:focus-visible{background:var(--accent);color:#fff}
.rot.editando .row{background:color-mix(in srgb,var(--accent) 6%,transparent)}
.rot.editando .band{background:color-mix(in srgb,var(--accent) 16%,var(--band));border-color:color-mix(in srgb,var(--accent) 45%,var(--line-strong))}
.rot.editando{box-shadow:inset 3px 0 0 var(--accent)}
.edbl{font-size:11px;padding:3px 10px;border-radius:99px;color:var(--accent);border:1px solid var(--accent);background:transparent;font-weight:600;letter-spacing:.02em}
.edbl:hover{background:var(--accent-bg)}
.edbl[aria-pressed="true"]{background:var(--accent);color:#fff}

@media (max-width:1100px){
  body{height:auto}
  .shell{grid-template-columns:1fr}
  .side{flex-direction:row;flex-wrap:wrap;align-items:center;gap:12px}
  .side hr,.stepper li::after{display:none}
  .stepper{flex-direction:row;flex-wrap:wrap}
  .meta{flex-direction:row;flex-wrap:wrap;gap:16px}
  .right{height:80vh}
  .left{overflow:visible}
  .left>.lib{flex:none;min-height:360px}
  .wrap,.shell,.mainc,.edv,.upv{flex:none;min-height:auto;overflow:visible}
  .main{min-height:auto}
  .left .prev{width:100%}
}
@media (max-width:900px){
  body{height:auto}
  .main{grid-template-columns:1fr}
  .left{overflow:visible}
  .right{height:80vh}
  .rhead,.row{grid-template-columns:26px 150px minmax(0,1fr)}
}
@media (max-width:520px){
  .rhead,.row{grid-template-columns:24px minmax(0,1fr)}
  .rhead div:nth-child(2){display:none}
  .row .vc{grid-column:2;border-right:0;border-bottom:1px dashed var(--line)}
  .row .ac{grid-column:2}
  .stats{grid-template-columns:1fr 1fr}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>

<header class="top">
  <div class="logo"><span class="mk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5v17" stroke="#fff" stroke-width="2" stroke-dasharray="2.2 2.2"/><path d="M9.5 6v12l9.5-6z" fill="#fff"/></svg></span><span><b>Protótipo Assistente Edição</b><small>Studio</small></span></div>
  <div class="tarefas" id="tarefas" aria-live="polite" hidden></div>
  <div class="who">
    <label for="lang" class="lab">Idioma</label>
    <select id="lang"><option value="PT-BR">Português (BR)</option><option value="EN">Inglês</option><option value="ES">Espanhol</option><option value="auto">Detectar automaticamente</option></select>
    <div class="seg" role="group" aria-label="Tema"><button id="th-dark" type="button">☾ Escuro</button><button id="th-light" type="button">☀ Claro</button></div>
    <button type="button" class="gear" id="bChaves" title="Chaves das APIs" aria-label="Chaves das APIs" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.5 7.5 0 0 0-2.6-1.5L14 2.6h-4l-.5 2.4a7.5 7.5 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 0 0 2.6 1.5l.5 2.4h4l.5-2.4a7.5 7.5 0 0 0 2.6-1.5l2.3.9 2-3.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><i class="gdot" id="gdot"></i></button>
    <div class="av" title="Editor conectado">ED</div>
  </div>
</header>
<!-- enquadramento aberto a partir da prévia (Cortes, Validação, Inserts) -->
<dialog class="dlg dlgenq" id="dlgEnq" aria-label="Enquadramento">
  <div class="dlghead"><b>Enquadramento</b><div class="enqchips" id="enqChips"></div><button type="button" class="dlgx" id="fechaEnq" aria-label="Fechar">✕</button></div>
  <div class="dlgbody"></div>
</dialog>
<!-- chaves das APIs: ficam numa janela aberta pela engrenagem do topo -->
<dialog class="dlg" id="dlgChaves" aria-label="Chaves das APIs">
  <div class="dlghead"><b>Chaves das APIs</b><button type="button" class="dlgx" id="fechaChaves" aria-label="Fechar">✕</button></div>
  <div class="keys" id="keys"><span class="lab">Chaves</span></div>
</dialog>

<div class="wrap">
  <div class="shell">
    <aside class="side" aria-label="Etapas">
      <h2>Protótipo</h2>
      <div class="okline wait" id="okline">aguardando o vídeo</div>
      <div class="okline wait" id="keyline" hidden>chaves: 0 de 4</div>
      <hr>
      <ol class="stepper">
        <li id="st-up" class="on" role="button" tabindex="0" aria-current="step"><span class="dot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>Upload do vídeo</li>
        <li id="st-cut" class="lock" role="button" tabindex="0" aria-disabled="true"><span class="dot"></span>Cortes</li>
        <li id="st-val" class="lock" role="button" tabindex="0" aria-disabled="true"><span class="dot"></span>Validação</li>
        <li id="st-ed" class="lock" role="button" tabindex="0" aria-disabled="true"><span class="dot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h5.5L12.5 5.5V13.5H4z M6 8h4.5M6 10.5h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></span>Inserts</li>
        <li id="st-mo" class="lock" role="button" tabindex="0" aria-disabled="true"><span class="dot"></span>Motion</li>
      </ol>
      <div class="mocats" id="moCats" role="group" aria-label="Categorias de motion" hidden></div>
    </aside>
    <section class="mainc">
      <div class="prog" id="prog" aria-label="Progresso"><i></i><i></i><i></i><i></i><i></i><span></span></div>
      <div class="procbar" id="procbar" hidden><div class="pbtxt"><span id="pbLabel">Aguardando os vídeos</span><b id="pbPct"></b></div><div class="pbbar"><i id="pbFill"></i></div></div>
      <div id="view-up" class="upv">
        <div class="mhead"><h1>Envie o vídeo bruto</h1><p>O vídeo fica no seu computador. Só o áudio vai para a transcrição.</p></div>
        <div class="upgrid">
          <div>
            <div class="drop" id="drop">
              <span class="dic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
              <h2>Arraste o vídeo (ou as partes) para cá</h2>
              <p>ou</p>
              <button class="btnp" id="pick" type="button">Selecionar vídeos</button>
              <p>Qualquer formato e tamanho · o arquivo não sai do seu computador</p>
              <button class="lnk" id="demo" type="button">Abrir o exemplo sem enviar vídeo</button>
            </div>
            <div id="upfile" hidden>
              <div class="enq" id="enq" hidden></div>
              <div class="flist" id="flist"></div>
              <div class="fltools"><span class="tsub" id="flinfo"></span><button type="button" id="trocar">Trocar vídeos</button></div>
              <ol class="proc" id="proc"></ol>
              <div class="upnote" id="upnote">Insira as chaves da ElevenLabs e da Anthropic antes de enviar o vídeo. Sem as chaves, os cortes abrem com o roteiro de exemplo.</div>
            </div>
          </div>
          <aside class="opts" aria-label="Opções da transcrição">
            <div class="procbar mini" id="procbar2" hidden role="status"><div class="pbtxt"><span id="pbLabel2"></span><b id="pbPct2"></b></div><div class="pbbar"><i id="pbFill2"></i></div></div>
            <div><label class="lab" for="lang2">Idioma da fala</label>
              <select id="lang2"><option value="PT-BR">Português (BR)</option><option value="EN">Inglês</option><option value="ES">Espanhol</option><option value="auto">Detectar automaticamente</option></select>
              <div class="tsub">Define o motor de transcrição mais adequado.</div></div>
            <div><span class="lab">Pessoas falando</span>
              <div class="seg full" id="spk" role="group" aria-label="Pessoas falando"><button type="button" class="on" data-v="1" aria-pressed="true">1</button><button type="button" data-v="2" aria-pressed="false">2</button><button type="button" data-v="3" aria-pressed="false">3 ou mais</button></div>
              <div class="tsub">Ajuda a separar as vozes na transcrição.</div></div>
            <div class="rotin" id="rotin"><label class="lab" for="roteiro">Roteiro (opcional)</label>
              <textarea id="roteiro" rows="5" spellcheck="false" placeholder="Cole aqui o texto do roteiro ou arraste o arquivo para cá"></textarea>
              <div class="rotact"><button type="button" id="rotArq">Enviar arquivo</button><span class="tsub" id="rotInfo">.txt, .md ou .docx</span></div>
              <input type="file" id="rotFile" accept=".txt,.md,.docx,.srt,.vtt,text/plain" hidden>
              <div class="tsub">Com o roteiro, a IA compara com o que foi gravado: falas puladas e trechos diferentes aparecem na etapa Validação.</div></div>
            <div><span class="lab">Blocos</span>
              <label class="sw swup" for="blocosAuto"><span class="swt"><b>Sugestão automática de separação em blocos</b></span><input type="checkbox" id="blocosAuto" role="switch" checked><span class="knob" aria-hidden="true"></span></label>
              <div class="tsub">Desligado, tudo começa num bloco só e você cria os blocos com o + ao lado das falas.</div></div>
            <div><span class="lab">Motor da transcrição</span>
              <div class="seg full" id="motorTr" role="group" aria-label="Motor da transcrição"><button type="button" data-v="scribe_v3" aria-pressed="false">Scribe v3 · novo</button><button type="button" data-v="scribe_v2" class="on" aria-pressed="true">Scribe v2 · padrão</button><button type="button" data-v="scribe_v1" aria-pressed="false">Scribe v1</button></div>
              <div class="tsub" id="motorInfo">ElevenLabs. Se a transcrição vier com erros, troque o motor e transcreva de novo.</div></div>
            <!-- TEMPORÁRIO (05/12): Vídeo Teste, para testar sem chamar as APIs (teste.js) -->
            <div class="vteste" id="vteste"><span class="lab">Vídeo teste · temporário</span>
              <div class="vtrow"><button type="button" id="vtBtn" disabled>Vídeo Teste</button><button type="button" class="lnk" id="vtSalvar" hidden>Salvar este vídeo como Vídeo Teste</button></div>
              <div class="tsub" id="vtInfo"></div></div>
            <div class="upact"><button class="btnp" id="enviar" type="button" hidden>Enviar</button><button class="btnp" id="goed" type="button" disabled>Ir para os cortes</button><button type="button" id="retry" hidden>Tentar de novo</button><button type="button" id="semia" hidden>Continuar sem a IA</button></div>
          </aside>
        </div>
      </div>
      <div id="view-ed" class="edv" hidden>
      <div class="mhead"><div class="mhrow"><h1 id="edh1">Revise os cortes</h1><div class="hstats cut-only" id="hstats"></div></div><p id="edp">Clique numa palavra para cortar só ela (ou arraste sobre várias). Clique no espaço vazio da fala para cortar a fala inteira.</p></div>
<main class="main">
  <section class="left" aria-label="Prévia e resumo">
    <div class="card">
      <div class="prev" id="prev"><span class="play" aria-hidden="true"></span></div>
      <div class="transport" role="group" aria-label="Controles da prévia">
        <button type="button" class="moleg leg-only" id="moLeg" role="switch" aria-checked="true" title="Mostrar ou esconder a legenda no preview (texto do roteiro)"><span>Legendas</span><i aria-hidden="true"></i></button>
        <button type="button" class="tbtn tplay" id="bPlay" aria-label="Tocar"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/><rect x="13.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/></svg><span>Tocar</span></button>
        <button type="button" class="tbtn" id="bRestart" aria-label="Tocar do começo" title="Tocar do começo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12a6.5 6.5 0 1 0 2.1-4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M4.5 4v4.6h4.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Do começo</span></button>
        <span class="ttime" id="ttime">0:00 / 0:00</span>
        <button type="button" class="tbtn texp tenq" id="bEnq" aria-label="Ajustar enquadramento" title="Ajustar enquadramento"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v14h14M3 7h14v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <button type="button" class="tbtn texp" id="bExp" aria-label="Expandir o preview" title="Expandir o preview" aria-pressed="false"><svg class="ic-max" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><svg class="ic-min" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div>
      <div class="tzoombar"><label for="tzoom">Zoom</label><button type="button" id="tzMenos" aria-label="Diminuir zoom">−</button><input id="tzoom" type="range" min="0" max="100" step="1" value="0" aria-label="Zoom da linha do tempo"><button type="button" id="tzMais" aria-label="Aumentar zoom">+</button><b id="tzv">1x</b></div>
      <div class="tscroll" id="tscroll"><div class="tline" id="tline" role="slider" tabindex="0" aria-label="Linha do tempo da prévia editada"><div class="truler" id="truler"></div><div class="tl" id="tl"></div><div class="tneedle" id="tneedle"><span class="thead"></span><span class="ttip" id="ttip">0,0s</span></div></div></div>
      <div class="legend"><span style="--c:var(--accent)">Apresentador</span><span class="ed-only" style="--c:var(--ok)">Com insert</span><span style="--c:var(--cortado-marca)">Ponto onde algo foi removido (passe o mouse)</span></div>
      <div class="prevcap" id="prevcap">Prévia do vídeo sem os cortes · clique numa miniatura do roteiro para ver o insert aqui</div>
      <div hidden><b id="bruto">2:41</b><b id="fin">--</b></div>
    </div>
    <!-- etapa Motion (05/12): estilos e templates embaixo da linha do tempo; o resto vem do motion.js -->
    <!-- 05/12: templates no lugar do cartão de baixo (mesma altura das outras etapas, o preview não encolhe);
         exportar e baixar vídeos do banco foram para a coluna da direita, embaixo do roteiro -->
    <div class="card mo-only motpl" id="motpl">
      <div class="motop"><b>Templates <span id="moCatNome"></span></b><div class="moestilos" id="moEstilos" role="group" aria-label="Estilo dos motions"></div><button type="button" class="mosom on" id="moSom" aria-pressed="true">🔊 Sons</button><small>clique para ver no preview · arraste até a fala para fixar o template dela</small></div>
      <div class="mogrid" id="moGrid"></div>
    </div>
    <div class="card cut-only cutcard">
      <div class="partes" id="partes" hidden></div>
      <div class="cutsum" id="cutsum"></div>
      <button class="export" id="valida" style="margin-top:12px">Concluir cortes e ir para a validação</button>
      <div class="sub" style="margin-top:8px">Você pode voltar aos cortes a qualquer momento. O que for devolvido aparece de novo nos inserts.</div>
    </div>
    <div class="card val-only cutcard valcard">
      <div class="valsum" id="valsum"></div>
      <button class="export" id="conferir" style="margin-top:12px">Ir para os inserts</button>
    </div>
    <div class="card lib ed-only" hidden>
      <nav class="rail" role="tablist" aria-label="Biblioteca">
        <button class="rbtn on" data-tab="let" role="tab" aria-selected="true"><span class="ri"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M12 6v13M8.5 19h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><span>Letterings</span></button>
        <button class="rbtn" data-tab="tri" role="tab" aria-selected="false"><span class="ri"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16.5" cy="16" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg></span><span>Trilhas</span></button>
        <button class="rbtn" data-tab="vin" role="tab" aria-selected="false"><span class="ri"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="9" width="17" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.8 9L19 4.8l.9 3.2M8 7.8l2.4 2.2M12.6 6.5l2.4 2.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></span><span>Vinhetas</span></button>
      </nav>
      <div class="libmain">
        <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="libq" type="search" placeholder="Buscar letterings" aria-label="Buscar na biblioteca"></label>
        <div id="tab-let">
          <div class="packs" id="packs" role="listbox" aria-label="Pacotes de lettering"></div>
          <div class="vhead" id="vhead"></div>
          <div class="vars" id="vars"></div>
        </div>
        <div id="tab-tri" hidden>
          <div class="vhead">Trilhas tratadas para fundo · salvas no servidor</div>
          <div class="tris" id="tris"></div>
        </div>
        <div id="tab-vin" hidden>
          <div class="vhead">Vinhetas de abertura e fechamento · salvas no servidor</div>
          <div id="vins"></div>
        </div>
      </div>
    </div>
    <audio id="aud" preload="none"></audio>
    <div class="card ed-only cutcard inscard">
      <div class="lab">Resumo dos inserts</div>
      <div class="csg">
        <span><b id="insTot">0</b>inserts</span>
        <span><b id="insUp">0</b>enviados</span>
        <span><b id="insBanco">0</b>do banco</span>
        <label class="sw" for="audfx" hidden title="Padrão CT: DeNoise, Dynamics, Vocal Enhancer e limitador em −3 dB">
          <span class="swt"><b>Tratar áudio</b></span>
          <input type="checkbox" id="audfx" role="switch" checked>
          <span class="knob" aria-hidden="true"></span>
        </label>
      </div>
      <button class="export" id="irMotion" style="margin-top:12px">Ir para Motion</button>
      <div class="sub" style="margin-top:8px">O XML para o Premiere é exportado na etapa Motion.</div>
    </div>
  </section>

  <section class="right" aria-label="Roteiro">
    <div class="rhead"><div></div><div>VÍDEO</div><div>ÁUDIO</div></div>
    <div class="rot" id="rot"></div>
    <div class="foot" id="tot"></div>
    <!-- etapa Motion (05/12): gerar os motions com a IA + export do XML e download dos vídeos do banco (última etapa) -->
    <div class="mo-only mocard modir">
      <div class="mobar" id="moBar" hidden><div class="vbarl"><span id="moBarTxt">Gerando os motions…</span><b id="moBarPct">0%</b></div><div class="vbart"><i id="moBarFill"></i></div></div>
      <div class="mobtns"><button type="button" class="export mogerar" id="moGerar" disabled>✦ Gerar motions com a IA</button><button class="export" id="exp">Exportar XML e Inserts</button></div>
      <div class="sub" id="moGerMsg"></div>
      <div class="sub" id="expmsg"></div>
    </div>
  </section>
</main>
      </div>
    </section>
  </div>
</div>
<input type="file" id="vidfile" accept="video/*,.mxf,.mov,.mp4,.mkv,.avi,.mts,.m2ts" multiple hidden>
<input type="file" id="file" accept="image/*,video/*" hidden>
<input type="file" id="vfile" accept="video/*,.mogrt,.mov,.mp4" hidden>

<script src="lib/mediabunny-1.66.5.min.js"></script>
<script src="motion.js" defer></script>
<script src="motion_som.js" defer></script>
<script src="youtube.js" defer></script>
<script src="teste.js" defer></script>
<script>if(!window.Mediabunny)document.write('<script src="https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/dist/bundles/mediabunny.min.cjs"><\/script>');</script>
<script>
const R=(t,d,o={})=>Object.assign({type:'row',t,d,cut:false,v:{kind:'ap'},kw:'máquina CNC'},o);
const B=(name,alvo)=>({type:'band',name,alvo});
const items=[
B('Gancho',3),
R('Você sabia que... não, deixa eu começar de novo.',5,{cut:true,tag:['tomada descartada','danger']}),
R('Você sabia que um acidente com CNC acontece em menos de um segundo?',4,{kw:'acidente industrial'}),
B('O problema',12),
R('Muita gente opera a máquina sem conferir as proteções, com pressa de terminar a peça.',7,{kw:'operador fábrica'}),
R('[ pausa 3,6 s ]',4,{cut:true,tag:['silêncio','danger']}),
R('E aí, tipo, é, basta um descuido com a porta aberta.',6,{tag:['vício: "tipo, é"','warning'],sug:'B-roll da porta abrindo',kw:'porta máquina CNC',v:{kind:'stock',q:'porta máquina CNC',idx:0}}),
B('A solução',35),
R('A NR-12 define as proteções obrigatórias: barreiras físicas, intertravamento da porta e botão de emergência.',10,{sug:'lettering com "NR-12"',sl:0,kw:'segurança industrial',ltDef:['NR-12: segurança em máquinas','NR-12\n\nBarreiras físicas\n\nIntertravamento da porta\n\nBotão de emergência']}),
R('Antes de ligar, confira se a porta trava, se o botão de emergência responde e se a peça está bem fixada.',12,{sug:'caixa lateral com o checklist',sl:1,kw:'botão de emergência',ltDef:['Confira antes de ligar','Antes de ligar, confira:\n\nA porta trava\n\nO botão de emergência responde\n\nA peça está bem fixada']}),
R('E nunca coloque a mão dentro da área de trabalho com o eixo girando.',9,{sug:'close do eixo girando',kw:'fresadora girando'}),
R('Isso aí eu já falei antes, né, mas vale repetir de novo.',8,{cut:true,tag:['repetição','danger']}),
B('Chamada de ação',10),
R('Quer aprender a operar com segurança? Conheça os cursos de usinagem do SENAI.',8,{kw:'estudantes oficina'}),
R('Acho que é isso, pode cortar aqui.',6,{cut:true,tag:['fora do conteúdo','danger']})
];
(function(){let t0=2;items.forEach(it=>{if(it.type==='row'){it.start=t0;it.end=t0+it.d;t0=it.end+0.3;}});})();
let vinTitle='Segurança em máquinas CNC';
const shots=['close lateral','plano aberto','detalhe em câmera lenta','plano médio','vista de cima','travelling','plano americano','close frontal'];
const $=id=>document.getElementById(id);
const rot=$('rot'),tl=$('tl'),fin=$('fin'),tot=$('tot'),fileIn=$('file'),prev=$('prev'),prevcap=$('prevcap'),nins=$('nins');
let fileTarget=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function stockInfo(v){const n=v.idx%8;return{src:'Pixabay',label:v.q+' · '+shots[n],t:(n%5)+1,dur:(6+((n*3)%9))+' s'};}
function tile(info){return '<div class="tile" style="background:var(--t'+info.t+');color:var(--t'+info.t+'i)"><span class="cam"></span><span>'+info.dur+'</span></div>';}
function stockHit(v){return v.hits&&v.hits.length?v.hits[v.idx%v.hits.length]:null;}
function showStock(v){
  {const it=items.find(i=>i.v===v);if(it&&verInsert(it))return;}
  const h=stockHit(v);
  if(h){const src=(h.videos.small&&h.videos.small.url)||h.videos.tiny.url;prev.innerHTML='<video muted autoplay loop playsinline controls></video>';prev.querySelector('video').src=src;prevcap.textContent='Insert · Pixabay · '+h.tags+' · '+h.duration+' s';return;}
  const i=stockInfo(v);prev.innerHTML=tile(i);prevcap.textContent='Insert · '+i.src+' · '+i.label+(keyVals.pixabay?'':' (simulado: sem chave do Pixabay)');
}
async function pixHits(v){
  if(v.hits||v.loading||!keyVals.pixabay)return;v.loading=true;
  try{
    // busca feita a partir das palavras selecionadas (português): lang=pt e, se não achar nada, tenta com menos palavras
    const tentativas=[v.q,...(v.alts||[])];
    if(v.pt){const ws=v.q.split(' ').filter(Boolean);if(ws.length>2)tentativas.push([...ws].sort((a,b)=>b.length-a.length).slice(0,2).join(' '));if(ws.length>1)tentativas.push([...ws].sort((a,b)=>b.length-a.length)[0]);}
    v.hits=[];
    for(const q of tentativas){
      const u='https://pixabay.com/api/videos/?key='+encodeURIComponent(keyVals.pixabay)+'&q='+encodeURIComponent(q.slice(0,100))+'&per_page=20&safesearch=true'+(v.pt?'&lang=pt':'');
      const r=await fetch(u);if(!r.ok)throw new Error('Pixabay respondeu '+r.status);const j=await r.json();
      // o Pixabay também devolve vídeos que batem com uma palavra só (ex.: "running"): fica com os que têm nas tags
      // pelo menos 2 palavras da busca (ou todas, se a busca tiver 1 ou 2), os mais parecidos primeiro
      const ws=q.toLowerCase().split(/\s+/).filter(w=>w.length>2),min=Math.min(2,ws.length);
      const nota=h=>{const tags=String(h.tags||'').toLowerCase().split(/\s*,\s*/),tk=new Set(tags.join(' ').split(/\s+/));
        return ws.filter(w=>tk.has(w)||tk.has(w.replace(/s$/,''))||tk.has(w+'s')).length+(tags.includes(q.toLowerCase())?2:0);};
      const bons=(j.hits||[]).map(h=>({h,n:nota(h)})).filter(x=>x.n>=min).sort((a,b)=>b.n-a.n).map(x=>x.h);
      if(bons.length){v.hits=bons;v.qUsada=q!==v.q?q:null;break;}
    }}
  catch(e){v.hits=[];v.err=String(e.message||e);}
  v.loading=false;
}
function vcell(it){
  const el=it.vcEl,v=it.v;let h='';
  const stx=selTexto(it);
  if(stx)h+='<div class="selbusca"><div class="sq">Palavras selecionadas: <q>'+esc(stx)+'</q></div><div class="sbr"><button type="button" class="buscasel">🔍 Buscar vídeo</button><button type="button" class="buscayt" title="Busca no YouTube só vídeos Creative Commons (reuso permitido com crédito)">▶ YouTube CC</button><button type="button" class="limpasel" title="Limpar a seleção">Limpar</button></div></div>';
  if(v.kind==='up'){
    h+='<div class="th" data-p>'+(v.thumb?'<img alt="">':'<span style="font-size:11px;color:var(--muted);padding:8px;text-align:center">Formato sem prévia no navegador</span>')+(v.isVideo&&v.thumb?'<span class="badge">frame '+v.t+'</span>':'')+'</div>';
    h+='<div class="cap">'+(v.isVideo?'Vídeo enviado':'Imagem enviada')+' · '+esc(v.name)+'</div>';
  }else if(v.kind==='stock'){
    const hit=stockHit(v);
    if(v.preparando)h+='<div class="th" data-p><span style="font-size:11px;color:var(--muted);padding:8px;text-align:center">✦ A IA está montando a busca em inglês…</span></div><div class="cap">Pixabay</div>';
    else if(hit)h+='<div class="th" data-p><video muted playsinline preload="metadata" src="'+esc(hit.videos.tiny.url)+'#t=1"></video></div><div class="cap" title="'+esc(hit.tags)+'">Pixabay · '+esc(hit.tags)+' · '+hit.duration+' s</div>';
    else if(keyVals.pixabay)h+='<div class="th" data-p><span style="font-size:11px;color:var(--muted)">'+(v.loading||!v.hits?'Buscando no Pixabay…':(v.err?esc(v.err):'Nada encontrado para "'+esc(v.q)+'"'))+'</span></div><div class="cap">Pixabay · '+esc(v.q)+'</div>';
    else{const i=stockInfo(v);h+='<div class="th" data-p>'+tile(i)+'</div><div class="cap">'+i.src+' · '+esc(i.label)+' (simulado)</div>';}
    if(!v.preparando){
      h+='<div class="qrow"><input class="q" aria-label="Termo de busca"><button class="another">↻ Buscar outra</button></div>';
      if(v.cena||v.aviso||v.qUsada)h+='<div class="cap" style="margin-top:4px">'+(v.cena?'✦ '+esc(v.cena):'')+(v.qUsada?' · achado com "'+esc(v.qUsada)+'"':'')+(v.aviso?esc(v.aviso):'')+'</div>';
    }
  }
  if(v.kind==='yt'&&typeof ytCelula==='function')h+=ytCelula(it,v);
  if(v.kind==='ap'){
    h+='<button type="button" class="addins tog" aria-expanded="'+!!it._menu+'" aria-label="Inserir imagem ou vídeo nesta fala"><span class="pl" aria-hidden="true">+</span><span>Inserir imagem ou vídeo</span></button>';
  }else{
    h+='<div class="insact"><button type="button" class="tog" aria-expanded="'+!!it._menu+'">Trocar</button><button type="button" class="rem">Remover</button></div>';
  }
  if(it._menu)h+='<div class="menu"><button data-o="up">Enviar do computador</button><button data-o="stock">Buscar no banco de vídeos (Pixabay)</button><button data-o="yt">Buscar no YouTube (só Creative Commons)</button></div>';
  // 05/12 noite: as sugestões de insert ("✦ Sugestão: … buscar") saíram da tela a pedido do usuário (it.sug segue no dado)
  el.innerHTML=h;
  const rem=el.querySelector('.rem');if(rem)rem.onclick=()=>{it.v={kind:'ap'};it._menu=false;vcell(it);times();prevDefault();};
  if(v.kind==='up'&&v.thumb)el.querySelector('img').src=v.thumb;
  if(v.kind==='stock'&&!v.preparando){const q=el.querySelector('.q');q.value=v.q;
    q.onchange=()=>{v.q=q.value.trim()||it.kw;v.idx=0;v.hits=null;v.err=null;v.alts=null;v.qUsada=null;v.aviso=null;vcell(it);showStock(v);};
    el.querySelector('.another').onclick=()=>{v.idx++;vcell(it);showStock(v);};
    if(keyVals.pixabay&&!v.hits&&!v.loading)pixHits(v).then(()=>{if(it.v===v){vcell(it);if(stockHit(v))showStock(v);}});}
  if(v.kind==='yt'&&typeof ytLigar==='function')ytLigar(it,el);
  const th=el.querySelector('.th');
  if(th)th.onclick=()=>{
    if(v.kind==='yt'){ytVer(it);return;}
    if(verInsert(it))return;
    if(v.kind==='stock')showStock(v);
    else if(v.thumb){prev.innerHTML='<img alt="">';prev.querySelector('img').src=v.thumb;prevcap.textContent=(v.isVideo?'Frame do vídeo enviado · ':'Imagem enviada · ')+v.name;}};
  el.querySelector('.tog').onclick=()=>{it._menu=!it._menu;vcell(it);};
  el.querySelectorAll('.menu button').forEach(b=>b.onclick=()=>{
    const o=b.dataset.o;it._menu=false;
    if(o==='stock'){it.v={kind:'stock',q:it.kw,idx:0};vcell(it);times();showStock(it.v);}
    else if(o==='yt'){const rg=selRange(it);it.v={kind:'yt',q:selTexto(it)?termoBusca(selTexto(it)):(it.kw||''),idx:0,ini:rg?rg[0]:null,fim:rg?rg[1]:null};vcell(it);times();}
    else{fileTarget=it;vcell(it);fileIn.value='';fileIn.click();}});
  try{pintaBanco();}catch(e){}
  const bs=el.querySelector('.buscasel');
  // Buscar vídeo: antes do banco, a IA transforma a seleção (com o contexto da fala) num termo visual em inglês;
  // sem chave ou com erro, busca direto em português com as palavras selecionadas
  if(bs)bs.onclick=async()=>{
    it._menu=false;const rg=selRange(it);const v={kind:'stock',q:'',idx:0,preparando:true,ini:rg?rg[0]:null,fim:rg?rg[1]:null};it.v=v;vcell(it);times();
    try{const t=await termoComIA(it);if(it.v!==v)return;Object.assign(v,{q:t.q,alts:t.alts,cena:t.cena,preparando:false});}
    catch(e){if(it.v!==v)return;Object.assign(v,{q:termoBusca(selTexto(it)),pt:true,preparando:false,aviso:'IA indisponível ('+(e.message||e)+'): busca em português'});}
    vcell(it);showStock(v);};
  const by=el.querySelector('.buscayt');
  if(by)by.onclick=()=>{it._menu=false;const rg=selRange(it);it.v={kind:'yt',q:termoBusca(selTexto(it)),idx:0,ini:rg?rg[0]:null,fim:rg?rg[1]:null};vcell(it);times();};
  const ls=el.querySelector('.limpasel');
  if(ls)ls.onclick=()=>{it.sel.clear();if(it.el)it.el.querySelectorAll('.w.wsel').forEach(x=>x.classList.remove('wsel'));vcell(it);};
  const ap=el.querySelector('.apply');
  if(ap)ap.onclick=()=>{it.v={kind:'stock',q:it.kw,idx:0};vcell(it);times();showStock(it.v);};
}
function frameFrom(file){return new Promise(res=>{
  let done=false;const fin_=r=>{if(!done){done=true;res(r);}};
  const v=document.createElement('video');v.muted=true;v.preload='auto';v.playsInline=true;
  v.onerror=()=>fin_(null);
  v.onloadeddata=()=>{v.currentTime=Math.min(1,(v.duration||2)/10);};
  v.onseeked=()=>{try{const c=document.createElement('canvas');c.width=480;c.height=Math.round(480*(v.videoHeight||9)/(v.videoWidth||16));
    c.getContext('2d').drawImage(v,0,0,c.width,c.height);const s=Math.round(v.currentTime);
    fin_({thumb:c.toDataURL('image/jpeg',0.82),t:'00:'+String(s).padStart(2,'0')});}catch(e){fin_(null);}};
  v.src=URL.createObjectURL(file);setTimeout(()=>fin_(null),8000);});}
fileIn.onchange=async()=>{
  const f=fileIn.files[0],it=fileTarget;if(!f||!it)return;
  const rg=selRange(it),faixa={ini:rg?rg[0]:null,fim:rg?rg[1]:null};
  if(f.type.startsWith('image/')){const u=URL.createObjectURL(f);it.v=Object.assign({kind:'up',name:f.name,size:f.size,isVideo:false,thumb:u,url:u},faixa);
    const im=new Image();im.onload=()=>{it.v.w=im.naturalWidth;it.v.h=im.naturalHeight;};im.src=u;
    vcell(it);times();it.vcEl.querySelector('.th').click();return;}
  it.v=Object.assign({kind:'up',name:f.name,size:f.size,isVideo:true,thumb:null,t:'--',url:URL.createObjectURL(f)},faixa);vcell(it);times();
  const r=await probe(f);it.v.dur=r.dur;it.v.w=r.w;it.v.h=r.h;if(r.thumb){it.v.thumb=r.thumb;it.v.t=fmtDur(Math.min(Math.max(1,(r.dur||10)*.1),r.dur||1));}
  vcell(it);if(r.thumb)it.vcEl.querySelector('.th').click();};
let dragRow=null,dragMode=true;
// ao soltar depois de cortar/devolver palavras: toca a versão cortada da fala desde o começo (como no respiro) e segue tocando
document.addEventListener('mouseup',()=>{const it=dragRow;dragRow=null;selRow=null;
  if(it&&modo==='cut'){const s=inicioFala(it);if(s!=null)tocarDe(s);}});
let selRow=null,selMode=true;
function setSel(it,wi,v){
  if(!it.words[wi]||it.words[wi].cut)return;
  if(v)it.sel.add(wi);else it.sel.delete(wi);
  const s=it.el&&it.el.querySelector('.w[data-i="'+wi+'"]');if(s)s.classList.toggle('wsel',v);
  if(!it._selRaf){it._selRaf=1;setTimeout(()=>{it._selRaf=0;vcell(it);},0);}
}
// trecho (tempo do vídeo original) das palavras selecionadas
function selRange(it){if(!it.sel||!it.sel.size||!it.words)return null;const ix=[...it.sel].filter(i=>it.words[i]&&!it.words[i].cut).sort((a,b)=>a-b);
  return ix.length?[it.words[ix[0]].s,it.words[ix[ix.length-1]].e]:null;}
// onde o insert entra: só sobre as palavras selecionadas quando ele veio de uma seleção; senão, 3 a 4 s a partir do início da fala
function insRange(it){const v=it.v;if(!v||v.kind==='ap'||it.cut)return null;if(v.ini!=null)return [v.ini,v.fim];
  const g=keptGroups(it);if(!g.length)return null;const s=g[0].s,e=g[g.length-1].e;return [s,s+Math.min(4,Math.max(3,e-s))];}
function selTexto(it){return it.sel&&it.sel.size?[...it.sel].filter(i=>it.words[i]&&!it.words[i].cut).sort((a,b)=>a-b).map(i=>it.words[i].t).join(' ').replace(/[.,;:!?…"“”()]/g,' ').replace(/\s+/g,' ').trim():'';}
const STOP_PT=new Set('a o e é de da do das dos em no na nos nas um uma uns umas que para pra por pelo pela com sem se ao aos à às ou mas como mais muito já só também isso isto esse essa este esta você vocês eles elas ele ela nós eu me te lhe seu sua seus suas meu minha nosso nossa vai foi ser são está estão tem têm né então tipo aí quando onde qual quem até entre depois antes sobre'.split(' '));
// termo para o banco: as palavras escolhidas sem as palavras de ligação (o Pixabay busca com todas as palavras juntas)
function termoBusca(txt){const ws=txt.toLowerCase().split(' ').filter(w=>w&&!STOP_PT.has(w));return (ws.length?ws:txt.toLowerCase().split(' ')).slice(0,6).join(' ');}
// ---- quebra manual de bloco (Cortes): lápis na fala → clique numa palavra → dali em diante vira um bloco novo ----
// A 2ª metade ganha "quebra": na prévia e no XML vira um ponto de corte (clipe separado), sem tirar tempo.
let quebraRow=null;
addEventListener('keydown',e=>{if(e.key==='Escape'&&quebraRow){quebraRow=null;rot.querySelectorAll('.row.quebrando').forEach(r=>r.classList.remove('quebrando'));}});
function textoDe(ws){return ws.map(w=>w.t).join(' ').replace(/\s+([,.;:?!…])/g,'$1');}
function quebrarFala(it,wi){
  quebraRow=null;
  if(!it.words||wi<=0||wi>=it.words.length){render();return;}
  const i=items.indexOf(it);if(i<0)return;
  const novo=Object.assign({},it,{words:it.words.slice(wi),quebra:true,tag:null,sug:null,padIniF:0,v:{kind:'ap'},sel:null,el:null,vcEl:null});
  it.words=it.words.slice(0,wi);it.padFimF=0;if(it.sel)it.sel=null;
  [it,novo].forEach(r=>{r.start=r.words[0].s;r.end=r.words[r.words.length-1].e;r.t=textoDe(r.words);r.d=Math.max(0.1,r.end-r.start);});
  // a 2ª metade vira uma fala nova logo abaixo (sem separador de bloco); o corte fica marcado por "quebra"
  items.splice(i+1,0,novo);render();
  const s=inicioFala(novo);if(s!=null)tocarDe(s);
}
function juntarFalas(a,b){
  a.words=a.words.concat(b.words);a.end=b.end;a.t=textoDe(a.words);a.d=Math.max(0.1,a.end-a.start);a.padFimF=b.padFimF||0;
  const k=items.indexOf(b);if(k>=0)items.splice(k,1);
}
function setWord(it,wi,v){
  if(!it.words[wi]||it.words[wi].cut===v)return;
  it.words[wi].cut=v;
  const s=it.el&&it.el.querySelector('.w[data-i="'+wi+'"]');if(s)s.classList.toggle('wc',v);
  if(it.words.every(w=>w.cut)){it.words.forEach(w=>{w.cut=false;});it.cut=true;it.el.classList.add('cut');it.el.querySelectorAll('.w.wc').forEach(x=>x.classList.remove('wc'));dragRow=null;}
  times();
}
let editBl=false;
function render(){
  rot.innerHTML='';rot.classList.toggle('editando',editBl);
  try{lastPlaying=null;lastWordEl=null;}catch(e){}
  let ultParte=null;
  items.forEach((it,i)=>{
    const el=document.createElement('div');
    if(it.type==='band'){
      el.className='band';
      const prim=items.findIndex(x=>x.type==='band')===i;
      el.innerHTML='<div class="gut"><button class="mini minus" aria-label="Remover bloco" title="Remover bloco">−</button></div><div class="bi"><span class="nm" contenteditable="true" spellcheck="false"></span><span class="bt">'
        +(prim?'<button type="button" class="edbl" aria-pressed="'+editBl+'">'+(editBl?'Concluir edição':'Editar blocos')+'</button>':'')+'<span class="tm"'+(prim?' hidden':'')+'></span></span></div>';
      el.querySelector('.nm').textContent=it.name;
      // "Editar blocos": só neste modo aparecem o + entre as falas (novo bloco) e o − dos blocos
      const eb=el.querySelector('.edbl');if(eb)eb.onclick=e=>{e.stopPropagation();editBl=!editBl;rot.classList.toggle('editando',editBl);
        eb.textContent=editBl?'Concluir edição':'Editar blocos';eb.setAttribute('aria-pressed',editBl);};
      // remover um bloco criado por quebra junta de novo as duas metades da fala
      el.querySelector('.minus').onclick=()=>{const ant=items[i-1],dep=items[i+1];items.splice(i,1);
        if(it.deQuebra&&ant&&dep&&ant.type==='row'&&dep.type==='row'&&dep.quebra&&ant.sid===dep.sid)juntarFalas(ant,dep);
        render();};
      el.querySelector('.nm').oninput=e=>{it.name=e.target.textContent;};
    }else{
      el.className='row'+(it.cut?' cut':'')+(it===quebraRow?' quebrando':'');
      const tag=it.tag?'<span class="tag '+it.tag[1]+'">'+esc(it.tag[0])+'</span>':'';
      // vídeo em partes: etiqueta "Parte N" na primeira fala de cada parte
      const ptag=(fontes.length>1&&it.parte!=null&&it.parte!==ultParte&&fontes[it.parte])?'<span class="ptag" title="'+esc(fontes[it.parte].name)+'">Parte '+(it.parte+1)+'</span>':'';
      if(it.parte!=null)ultParte=it.parte;
      el.innerHTML='<div class="gut"><button class="mini plus" aria-label="Adicionar bloco aqui" title="Adicionar bloco aqui">+</button><button type="button" class="tes" aria-label="Cortar ou devolver a fala inteira" title="Cortar a fala inteira"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="4.2" cy="11.8" r="2.1" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11.8" cy="11.8" r="2.1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.7 10.3L12.2 2.6M10.3 10.3L3.8 2.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div><div class="vc"></div><div class="ac" role="button" tabindex="0">'+ptag+(it.start!=null?'<button type="button" class="tcode" title="Ouvir este trecho">▶ '+fmtDur(it.start)+'</button>':'')+'<span class="tx"></span>'+tag
        +(it.words&&(it.words.length>1||it.quebra)&&!it.cut?'<button type="button" class="lapis" title="Quebrar esta fala em um novo bloco" aria-label="Quebrar esta fala em um novo bloco"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.8 2.6l2.6 2.6-7.6 7.6-3.2.6.6-3.2z M9.6 3.8l2.6 2.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></button>'
          +'<div class="qhint">Clique na palavra que vai começar a nova fala <button type="button" class="qcancel">Cancelar</button>'
          +(it.quebra?'<button type="button" class="qjunta">Juntar com a fala de cima</button>':'')+'</div>':'')+'</div>';
      const txe=el.querySelector('.tx');
      // lápis: liga/desliga o modo de quebra desta fala
      const lap=el.querySelector('.lapis');if(lap)lap.onclick=e=>{e.stopPropagation();quebraRow=quebraRow===it?null:it;rot.querySelectorAll('.row.quebrando').forEach(r=>r.classList.remove('quebrando'));if(quebraRow===it)el.classList.add('quebrando');};
      const qc=el.querySelector('.qcancel');if(qc)qc.onclick=e=>{e.stopPropagation();quebraRow=null;el.classList.remove('quebrando');};
      // desfaz uma quebra: junta esta fala com a de cima (a metade anterior, mesmo trecho da transcrição)
      const qj=el.querySelector('.qjunta');if(qj)qj.onclick=e=>{e.stopPropagation();quebraRow=null;
        const k=items.indexOf(it);let a=null;for(let j=k-1;j>=0;j--){if(items[j].type==='row'){a=items[j];break;}}
        if(a&&a.sid===it.sid){juntarFalas(a,it);render();const s=inicioFala(a);if(s!=null)tocarDe(s);}};
      if(it.words&&it.words.length){
        txe.innerHTML=it.words.map((w,wi)=>'<span class="w'+(w.cut?' wc':'')+(it.sel&&it.sel.has(wi)?' wsel':'')+'" data-i="'+wi+'">'+esc(w.t)+'</span>').join(' ');
        // Inserts: clicar ou arrastar sobre as palavras seleciona o termo de busca do banco de vídeos
        txe.addEventListener('mousedown',e=>{const w=e.target.closest('.w');if(!w||it.cut||modo!=='ed')return;e.preventDefault();e.stopPropagation();
          const wi=+w.dataset.i;it.sel=it.sel||new Set();selMode=!it.sel.has(wi);selRow=it;setSel(it,wi,selMode);});
        txe.addEventListener('mouseover',e=>{if(selRow!==it||modo!=='ed')return;const w=e.target.closest('.w');if(w)setSel(it,+w.dataset.i,selMode);});
        txe.addEventListener('mousedown',e=>{const w=e.target.closest('.w');if(!w||it.cut||modo!=='cut')return;e.preventDefault();e.stopPropagation();
          // modo de quebra: a palavra clicada começa um bloco novo (não corta a palavra)
          if(quebraRow===it){quebrarFala(it,+w.dataset.i);return;}
          const wi=+w.dataset.i;dragMode=!it.words[wi].cut;dragRow=it;setWord(it,wi,dragMode);});
        txe.addEventListener('mouseover',e=>{if(dragRow!==it||modo!=='cut')return;const w=e.target.closest('.w');if(w)setWord(it,+w.dataset.i,dragMode);});
        txe.addEventListener('click',e=>{if(e.target.closest('.w')&&!it.cut)e.stopPropagation();});
      }else txe.textContent=it.t;
      // play da fala: toca a versão cortada (pula as palavras removidas) e segue para as próximas falas;
      // numa fala cortada inteira, toca o trecho original só para ouvir o que foi removido
      const tcb=el.querySelector('.tcode');if(tcb)tcb.onclick=e=>{e.stopPropagation();const s=inicioFala(it);if(s!=null)tocarDe(s);else seekTo(it.start,it.end);};
      if(it.start!=null){
        const rp=document.createElement('div');rp.className='resp';
        rp.innerHTML='<span class="rg" title="Respiro no início do trecho: + começa mais cedo, − começa mais tarde"><em>Respiro antes</em><button type="button" data-k="padIniF" data-d="1" aria-label="Mais respiro antes">+</button><b class="rv" data-k="padIniF"></b><button type="button" data-k="padIniF" data-d="-1" aria-label="Menos respiro antes">−</button></span><span class="rg rfim" title="Respiro no fim do trecho: + termina mais tarde, − termina mais cedo"><button type="button" data-k="padFimF" data-d="-1" aria-label="Menos respiro depois">−</button><b class="rv" data-k="padFimF"></b><button type="button" data-k="padFimF" data-d="1" aria-label="Mais respiro depois">+</button><em>Respiro depois</em></span>';
        const pint=()=>rp.querySelectorAll('.rv').forEach(b=>{const n=it[b.dataset.k]||0;b.textContent=(n>0?'+':'')+n;b.classList.toggle('on',n!==0);});pint();
        rp.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b||modo!=='cut')return;
          const k=b.dataset.k;it[k]=Math.min(90,Math.max(-15,(it[k]||0)+(+b.dataset.d)*(e.shiftKey?15:3)));pint();times();
          // mudou o respiro: toca a versão cortada a partir do início desta fala e segue tocando normalmente
          const s=inicioFala(it);if(s!=null)tocarDe(s);});
        rp.addEventListener('mousedown',e=>e.stopPropagation());
        el.querySelector('.ac').appendChild(rp);
      }
      it.vcEl=el.querySelector('.vc');vcell(it);
      const ac=el.querySelector('.ac');
      const qh=el.querySelector('.qhint');if(qh)qh.addEventListener('click',e=>e.stopPropagation());
      const tog=()=>{if(modo!=='cut'||quebraRow===it)return;it.cut=!it.cut;el.classList.toggle('cut');times();};
      ac.onclick=tog;ac.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tog();}};
      const tesb=el.querySelector('.tes');
      const tesTit=()=>{tesb.title=it.cut?'Devolver a fala inteira':'Cortar a fala inteira';};tesTit();
      tesb.onclick=e=>{e.stopPropagation();tog();tesTit();};
      el.querySelector('.plus').onclick=()=>{
        items.splice(i,0,B('Novo bloco',null));render();
        const idx=items.slice(0,i+1).filter(x=>x.type==='band').length-1;
        const nm=rot.querySelectorAll('.band')[idx].querySelector('.nm');
        nm.focus();const r=document.createRange();r.selectNodeContents(nm);const s=getSelection();s.removeAllRanges();s.addRange(r);};
    }
    it.el=el;rot.appendChild(el);});
  times();
  if(modo==='val')pintaValidacao();
  if(typeof motionDecorar==='function')try{motionDecorar();}catch(e){console.error(e);}}
function times(){
  if(typeof calcRanges==='function')calcRanges();
  tl.innerHTML='';let keep=0,alvo=0,cur=null,ins=0;
  items.forEach(it=>{
    if(it.type==='band'){cur=it;it._k=0;if(it.alvo!=null)alvo+=it.alvo;return;}
    const kd=it.start!=null?rowKeepDur(it):(it.cut?0:it.d);
    if(kd>0&&edDur>0){
      const gg=keptGroups(it),a=src2ed(gg[0].s),b=src2ed(gg[gg.length-1].e);
      const s=document.createElement('div');s.className='tseg ap';s.style.left=(a/edDur*100)+'%';s.style.width=(Math.max(0,b-a)/edDur*100)+'%';tl.appendChild(s);
      // o verde do insert cobre só o trecho onde ele entra (as palavras selecionadas), por cima da fala
      // (nos Inserts e no Motion os inserts têm faixa própria — pintaInsLane — e o verde aqui sai)
      const ir=modo==='ed'||modo==='mo'?null:insRange(it);
      if(ir){const ia=src2ed(ir[0]),ib=src2ed(ir[1]);if(ib>ia){const g=document.createElement('div');g.className='tseg ins';g.style.left=(ia/edDur*100)+'%';g.style.width=((ib-ia)/edDur*100)+'%';g.style.zIndex=1;tl.appendChild(g);}}
    }
    if(kd>0){keep+=kd;if(cur)cur._k+=kd;if(it.v.kind!=='ap')ins++;if(it.lett!=null)ins++;}});
  items.forEach(it=>{if(it.type!=='band')return;const t=it.el.querySelector('.tm');
    t.textContent=Math.round(it._k)+' s';t.className='tm';
    it.el.classList.toggle('vazio',it._k<=0);});
  const rws=items.filter(i=>i.type==='row');
  const fc=rws.filter(i=>i.cut&&!i.silencio).length,pc=rws.filter(i=>i.cut&&i.silencio).length,wc=rws.reduce((a,i)=>a+(!i.cut&&i.words?i.words.filter(w=>w.cut).length:0),0);
  const insK=rws.filter(i=>!i.cut&&i.v&&i.v.kind!=='ap'&&rowKeepDur(i)>0);
  if(typeof pintaBanco==='function')try{pintaBanco();}catch(e){}
  if($('insTot')){$('insTot').textContent=insK.length;$('insUp').textContent=insK.filter(i=>i.v.kind==='up').length;$('insBanco').textContent=insK.filter(i=>i.v.kind==='stock'||i.v.kind==='yt').length;}
  // resumo dos cortes compacto ao lado do título "Revise os cortes" (no expandido, onde o título some, fica no cartão)
  const hs=$('hstats');if(hs)hs.innerHTML='<span><b>'+fc+'</b> falas</span><span><b>'+pc+'</b> pausas</span><span><b>'+wc+'</b> palavras</span><span><b>'+fmtT(edDur)+'</b> final</span>';
  const cs=$('cutsum');if(cs)cs.innerHTML='<div class="lab">Resumo dos cortes</div><div class="csg"><span><b>'+fc+'</b> falas</span><span><b>'+pc+'</b> pausas</span><span><b>'+wc+'</b> palavras</span><span><b>'+fmtT(edDur)+'</b> final</span></div>';
  keep=Math.round(keep);
  fin.textContent=fmtDur(keep);
  if(typeof pintaRegua==='function'){pintaRegua();}
  if(nins)nins.textContent=ins;
  // 05/12 (pedido do usuário): minutos e segundos; as horas só aparecem a partir de 1 hora
  {const h=Math.floor(keep/3600),mi=Math.floor(keep%3600/60),se=keep%60,u=(n,a,b)=>n+' '+(n===1?a:b);
    tot.textContent='Tempo total: '+(h?u(h,'hora','horas')+', ':'')+u(mi,'minuto','minutos')+' e '+u(se,'segundo','segundos');}
  try{pintaInsLane();}catch(e){console.error(e);}
  if(typeof pintaMotionLane==='function')try{pintaMotionLane();}catch(e){console.error(e);}}
// ---- faixa dos inserts na linha do tempo (05/12 noite, pedido do usuário: "como a timeline do Motion") ----
// Arrastar o bloco move o insert; o insert selecionado ganha alças nas pontas (esquerda = começo, direita = fim).
// Grava it.v.ini / it.v.fim (tempo do vídeo ORIGINAL, sempre dentro do que foi mantido), que a prévia (pintaInsert) e o
// XML (exportar → seqDe) já usam. Um insert não passa por cima do vizinho. No Motion a faixa fica no meio, mais baixa.
let insSelLane=null;
function insRotulo(it){const v=it.v;return v.kind==='up'?(v.name||'Enviado'):v.kind==='yt'?'YouTube CC · '+(v.q||''):'Banco · '+(v.q||'');}
function insFaixas(){const out=[];items.forEach(it=>{if(it.type!=='row')return;const rg=insRange(it);if(!rg)return;const a=src2ed(rg[0]),b=src2ed(rg[1]);if(b>a)out.push({it,a,b});});return out;}
function pintaInsLane(){const old=tl.querySelector('.inslane');if(old)old.remove();if((modo!=='ed'&&modo!=='mo')||!edDur)return;
  const ln=document.createElement('div');ln.className='inslane';ln.setAttribute('aria-label','Inserts na linha do tempo');
  if(insSelLane&&!insRange(insSelLane))insSelLane=null;
  insFaixas().forEach(({it,a,b})=>{const el=document.createElement('div');el.className='ib '+it.v.kind+(it===insSelLane?' on alcas':'');
    el.style.left=(a/edDur*100)+'%';el.style.width=((b-a)/edDur*100)+'%';
    const sp=document.createElement('span');sp.textContent=insRotulo(it);el.appendChild(sp);
    el.title=insRotulo(it)+' · '+fmtT(a)+' → '+fmtT(b)+' · arraste para mover'+(it===insSelLane?'; puxe as alças para mudar começo e fim':'; clique para ver as alças');
    el.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();insArrasta(e,it,el,ln,'m');});
    if(it===insSelLane)['e','d'].forEach(lado=>{const h=document.createElement('i');h.className='mh '+lado;h.title=lado==='d'?'Arraste para mudar o fim':'Arraste para mudar o começo';
      h.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();insArrasta(e,it,el,ln,lado);});el.appendChild(h);});
    ln.appendChild(el);});
  tl.appendChild(ln);}
function insIr(x){const m=videoPrincipal();if(!m)return;m.pause();rowMode=null;m.currentTime=ed2src(Math.max(0,Math.min(edDur-0.01,x)));}
function insArrasta(e0,it,el,ln,lado){const r=ln.getBoundingClientRect(),edT=x=>Math.max(0,Math.min(edDur,(x-r.left)/r.width*edDur));
  const rg=insRange(it);if(!rg)return;const a0=src2ed(rg[0]),b0=src2ed(rg[1]),t0=edT(e0.clientX),MIN=0.5;
  // limites: o fim do insert anterior e o começo do próximo (não sobrepõe)
  let lo=0,hi=edDur;insFaixas().forEach(f=>{if(f.it===it)return;if(f.b<=a0+0.001)lo=Math.max(lo,f.b);else if(f.a>=b0-0.001)hi=Math.min(hi,f.a);});
  let mexeu=false,s=a0,e=b0;
  const pinta=()=>{el.style.left=(s/edDur*100)+'%';el.style.width=((e-s)/edDur*100)+'%';el.title=insRotulo(it)+' · '+fmtT(s)+' → '+fmtT(e);};
  const mv=ev=>{const t=edT(ev.clientX);if(!mexeu&&Math.abs(ev.clientX-e0.clientX)<3)return;if(!mexeu){mexeu=true;el.classList.add('arrastando');}
    if(lado==='m'){const d=b0-a0;s=Math.max(lo,Math.min(hi-d,a0+(t-t0)));e=s+d;insIr(s+0.02);}
    else if(lado==='e'){s=Math.max(lo,Math.min(e-MIN,t));insIr(s+0.02);}
    else{e=Math.min(hi,Math.max(s+MIN,t));insIr(e-0.05);}
    pinta();};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);el.classList.remove('arrastando');
    if(mexeu){it.v.ini=ed2src(s);it.v.fim=ed2src(e);insSelLane=it;times();if(it.vcEl)vcell(it);}
    else{insSelLane=it;times();insIr(a0+0.02);if(it.el&&typeof seguirRoteiro==='function')seguirRoteiro(it.el);}};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);}
const packs=[
  {id:'ct',name:'CT — Cursos Técnicos',cover:'letterings/vinheta.jpg',items:[
    {n:'Lettering-esquerda',k:'le',img:'letterings/lettering-esquerda.jpg',uso:'Frases curtas, até 4 ou 5 palavras',demo:'Lettering para frases pequenas'},
    {n:'CaixaLateral-direita',k:'cl',img:'letterings/caixa-lateral-direita.jpg',uso:'Textos longos e listas, com linha em branco entre itens',demo:'Texto da caixa lateral com uma frase mais longa.\n\nSegundo item, separado por uma linha em branco.\n\nTerceiro item.'}]}
];
function defText(it,i){if(i==null)return null;if(it.ltDef&&it.ltDef[i])return it.ltDef[i];
  const tm=textoMantido(it),clean=tm.replace(/[.,!?;:]+$/,'');return i===0?clean.split(/\s+/).slice(0,4).join(' '):tm;}
function textoMantido(it){return it.words&&it.words.length?it.words.filter(w=>!w.cut).map(w=>w.t).join(' ').replace(/\s+([,.;:?!…])/g,'$1'):it.t;}
const PRES='<svg class="pres" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="1920" height="1080" fill="#8f9aa1"/><rect y="820" width="1920" height="260" fill="#7f8a91"/><circle cx="1000" cy="430" r="150" fill="#4b5359"/><path d="M600 1080C620 770 800 640 1000 640S1380 770 1400 1080Z" fill="#4b5359"/></svg>';
const MOL=c=>'<svg viewBox="0 0 60 52" aria-hidden="true"><line x1="16" y1="36" x2="36" y2="12" stroke="'+c+'" stroke-width="5"/><circle cx="36" cy="10" r="8" fill="'+c+'"/><circle cx="15" cy="37" r="11" fill="'+c+'"/><circle cx="45" cy="39" r="12" fill="'+c+'"/></svg>';
function compose(k,text){
  const t=text==null?'':text;let ov='';
  if(k==='le'){
    const w=t.trim().split(/\s+/).filter(Boolean).length;const fs=w>6?1.6:w>4?1.9:2.2;
    ov='<div class="le"><svg viewBox="0 0 640 360" aria-hidden="true"><defs><filter id="goo" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceGraphic" stdDeviation="14"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -12"/></filter></defs><g filter="url(#goo)" fill="#2c3037"><circle cx="105" cy="150" r="52"/><circle cx="440" cy="182" r="138"/><rect x="105" y="139" width="335" height="24"/></g></svg><div class="let" style="font-size:'+fs+'cqw">'+esc(t)+'</div></div>';
  }else{
    const lines=t.split('\n');const n=lines.length;const fs=n>16?1.6:n>11?1.9:2.2;
    ov='<div class="cl"><div class="clp" style="font-size:'+fs+'cqw">'+lines.map(l=>l.trim()===''?'<div class="gap"></div>':'<div>'+esc(l)+'</div>').join('')+'</div><div class="cli">'+MOL('#6d777d')+'</div><div class="clb">'+MOL('#2f80a8')+'</div></div>';
  }
  const bg=(typeof vid!=='undefined'&&vid&&vid.thumb)?'<img class="pres" alt="" src="'+vid.thumb+'">':PRES;
  return '<div class="stage">'+bg+ov+'</div>';
}
let packSel='ct',varSel=null;
function mockTile(p,txt){return '<div class="mock" style="background:var(--t'+p.t+');color:var(--t'+p.t+'i)">'+esc(txt)+'</div>';}
function renderPacks(){
  const box=$('packs');box.innerHTML='';
  packs.forEach(p=>{const b=document.createElement('button');b.className='pack'+(p.id===packSel?' on':'');
    b.setAttribute('role','option');b.setAttribute('aria-selected',p.id===packSel);
    b.innerHTML='<span class="pn"></span><span class="pc">'+p.items.length+'</span>';
    b.querySelector('.pn').textContent=p.name;
    b.onclick=()=>{packSel=p.id;varSel=null;renderPacks();items.forEach(it=>{if(it.type==='row'&&it.vcEl)vcell(it);});};box.appendChild(b);});
  const p=packs.find(x=>x.id===packSel);
  const q=($('libq').value||'').trim().toLowerCase();
  const list=p.items.map((v,i)=>[v,i]).filter(([v])=>!q||(v.n+' '+v.uso).toLowerCase().includes(q));
  $('vhead').textContent=list.length?'Clique para ver na prévia':'Nenhum lettering encontrado';
  const vb=$('vars');vb.innerHTML='';
  list.forEach(([v,i])=>{const b=document.createElement('button');b.className='var'+(varSel===i?' on':'');
    b.innerHTML='<span class="cov">'+(p.mock?mockTile(p,v.n):'<img alt="">')+'</span><span class="vn"></span><span class="vu"></span>';
    b.querySelector('.vn').textContent=v.n;b.querySelector('.vu').textContent=v.uso;if(!p.mock)b.querySelector('img').src=v.img;
    b.onclick=()=>{varSel=i;renderPacks();
      prev.innerHTML=compose(v.k,v.demo);
      prevcap.textContent='Lettering · '+v.n+' · texto de exemplo sobre apresentador ilustrativo';};
    vb.appendChild(b);});
}
renderPacks();
const trilhas=[{id:'ct',n:'Trilha CT',arq:'lose-51465.mp3',dur:'3:13',src:'trilhas/ct-trilha.mp3',tags:['Cursos Técnicos','fundo','loop com crossfade']}];
let tab='let',triSel='ct',triVol=-30,peaks={},playing=null;
const aud=$('aud');
function css(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();}
function drawWave(t){
  const c=document.querySelector('.wave[data-id="'+t.id+'"]');if(!c)return;
  const r=c.getBoundingClientRect(),dpr=devicePixelRatio||1;c.width=Math.max(1,r.width*dpr);c.height=r.height*dpr;
  const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
  const pk=peaks[t.id]||Array.from({length:90},(_,i)=>.25+.2*Math.abs(Math.sin(i*1.7))+.15*Math.abs(Math.sin(i*.37)));
  const n=pk.length,bw=c.width/n,prog=(playing===t.id&&aud.duration)?aud.currentTime/aud.duration:0;
  const on=css('--accent'),off=css('--line-strong');
  pk.forEach((p,i)=>{const h=Math.max(2*dpr,p*c.height);g.fillStyle=(i/n)<prog?on:off;g.fillRect(i*bw+bw*.18,(c.height-h)/2,bw*.64,h);});
}
async function loadPeaks(t){
  try{const buf=await (await fetch(t.src)).arrayBuffer();
    const ctx=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100);
    const ab=await ctx.decodeAudioData(buf);const d=ab.getChannelData(0),n=90,step=Math.floor(d.length/n);
    const out=[];let mx=0;for(let i=0;i<n;i++){let m=0;for(let j=i*step;j<(i+1)*step;j+=16){const v=Math.abs(d[j]);if(v>m)m=v;}out.push(m);if(m>mx)mx=m;}
    peaks[t.id]=out.map(v=>mx?v/mx:0);drawWave(t);}catch(e){}
}
const PLAY='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';
const PAUSE='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="2.5" width="3" height="11" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" fill="currentColor"/></svg>';
function renderTris(){
  const box=$('tris');box.innerHTML='';
  const q=($('libq').value||'').trim().toLowerCase();
  const list=trilhas.filter(t=>!q||(t.n+' '+t.tags.join(' ')).toLowerCase().includes(q));
  list.forEach(t=>{const el=document.createElement('div');el.className='trk'+(triSel===t.id?' on':'');
    el.innerHTML='<div class="trow"><button class="pbtn" aria-label="Ouvir prévia">'+(playing===t.id&&!aud.paused?PAUSE:PLAY)+'</button><canvas class="wave" data-id="'+t.id+'" aria-label="Forma de onda; clique para pular"></canvas></div>'+
      '<div class="tmeta"><div><div class="tn"></div><div class="tsub">'+t.dur+' · '+esc(t.arq)+' · prévia de 45 s</div></div><button class="use">'+(triSel===t.id?'✓ Em uso neste vídeo':'Usar neste vídeo')+'</button></div>'+
      '<div class="ttags">'+t.tags.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>'+
      (triSel===t.id?'<div class="vol"><label for="vol-'+t.id+'">Volume do fundo</label><input id="vol-'+t.id+'" type="range" min="-36" max="0" step="1" value="'+triVol+'"><output>'+triVol+' dB</output></div>':'');
    el.querySelector('.tn').textContent=t.n;
    el.querySelector('.pbtn').onclick=()=>{
      if(playing===t.id&&!aud.paused){aud.pause();}
      else{if(playing!==t.id){aud.src=t.src;playing=t.id;}aud.volume=Math.pow(10,Math.max(triVol,-36)/40);aud.play().catch(()=>{});}
      renderTris();};
    el.querySelector('.wave').onclick=e=>{if(playing!==t.id){aud.src=t.src;playing=t.id;}
      const r=e.currentTarget.getBoundingClientRect();const go=()=>{aud.currentTime=(e.clientX-r.left)/r.width*aud.duration;drawWave(t);};
      if(aud.duration)go();else aud.addEventListener('loadedmetadata',go,{once:true});aud.load&&!aud.duration&&aud.load();};
    el.querySelector('.use').onclick=()=>{triSel=triSel===t.id?null:t.id;renderTris();triSum();};
    const vol=el.querySelector('.vol input');
    if(vol)vol.oninput=()=>{triVol=+vol.value;el.querySelector('.vol output').textContent=triVol+' dB';if(playing===t.id)aud.volume=Math.pow(10,triVol/40);};
    box.appendChild(el);requestAnimationFrame(()=>drawWave(t));if(!peaks[t.id])loadPeaks(t);});
  const n=document.createElement('div');n.className='trk'+(triSel==null?' on':'');
  n.innerHTML='<div class="none"><span>Sem trilha de fundo</span><button class="use">'+(triSel==null?'✓ Selecionado':'Usar')+'</button></div>';
  n.querySelector('.use').onclick=()=>{triSel=null;renderTris();triSum();};box.appendChild(n);
}
function triSum(){if(!$('trisum'))return;const t=trilhas.find(x=>x.id===triSel);$('trisum').textContent=t?t.n+' · '+triVol+' dB':'Sem trilha de fundo';}
$('lang').onchange=()=>{const v=$('lang').value;if($('motor'))$('motor').textContent='ElevenLabs Scribe · '+(v==='auto'?'detecção automática':v);};
aud.ontimeupdate=()=>{const t=trilhas.find(x=>x.id===playing);if(t)drawWave(t);};
aud.onended=aud.onpause=()=>{if(tab==='tri')renderTris();};
document.querySelectorAll('.rbtn').forEach(b=>b.onclick=()=>{
  tab=b.dataset.tab;document.querySelectorAll('.rbtn').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b);});
  ['let','tri','vin'].forEach(k=>{$('tab-'+k).hidden=tab!==k;});
  $('libq').value='';$('libq').placeholder={let:'Buscar letterings',tri:'Buscar trilhas',vin:'Buscar vinhetas'}[tab];
  rerenderTab();});
function rerenderTab(){if(tab==='tri')renderTris();else if(tab==='vin')renderVins();else renderPacks();}
$('libq').oninput=rerenderTab;
const vinhetas={
  ab:{titulo:'Abertura',onde:'No início do vídeo',itens:[{id:'ct',n:'Vinheta CT',uso:'Com o título do vídeo',img:'letterings/vinheta.jpg'}]},
  fe:{titulo:'Fechamento',onde:'No fim do vídeo',itens:[{id:'ct-final',n:'Vinheta final CT',uso:'Logo de encerramento · 5 s',img:'letterings/vinheta-final.jpg'}]}
};
const vinPool={
  ab:[{id:'tpl-ab-clean',n:'Abertura clean',uso:'Título centralizado',mock:true,t:1},{id:'tpl-ab-rapida',n:'Abertura dinâmica',uso:'Título com transição rápida',mock:true,t:4}],
  fe:[{id:'tpl-fe-chamada',n:'Encerramento com chamada',uso:'Logo e convite para o curso',mock:true,t:2},{id:'tpl-fe-creditos',n:'Créditos',uso:'Equipe e instituição',mock:true,t:3}]
};
const vinSel={ab:{on:true,id:'ct',pick:false},fe:{on:true,id:'ct-final',pick:false}};
let vinTarget=null;
const ICO_TPL='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="9" y="2" width="5" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="9" width="5" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="9" y="9" width="5" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const ICO_UP='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 11V2.8M4.8 6L8 2.8 11.2 6M2.5 13.5h11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function vinCov(v){
  if(v.img)return '<img alt="">';
  if(v.mock)return '<div class="mock" style="background:var(--t'+v.t+');color:var(--t'+v.t+'i)">'+esc(v.n)+'</div>';
  return '<div class="mock" style="background:var(--sunk);color:var(--muted)">'+(v.mogrt?'MOGRT':'Sem prévia')+'</div>';
}
function vinShow(g,v){
  if(v.img){prev.innerHTML='<img alt="">';prev.querySelector('img').src=v.img;}
  else{prev.innerHTML=vinCov(v);prev.firstChild.style.fontSize='22px';}
  prevcap.textContent='Vinheta de '+g.titulo.toLowerCase()+' · '+v.n+(v.mock?' (template de exemplo)':'');
}
function vinTile(v,on,fn){
  const b=document.createElement('button');b.className='var'+(on?' on':'');
  b.innerHTML='<span class="cov">'+vinCov(v)+'</span><span class="vn"></span><span class="vu"></span>';
  if(v.img)b.querySelector('img').src=v.img;b.querySelector('.vn').textContent=v.n;b.querySelector('.vu').textContent=v.uso;
  b.title=v.n;b.onclick=fn;return b;
}
function renderVins(){
  const box=$('vins');box.innerHTML='';
  const q=($('libq').value||'').trim().toLowerCase();
  const match=v=>!q||(v.n+' '+v.uso).toLowerCase().includes(q);
  ['ab','fe'].forEach(k=>{
    const g=vinhetas[k],s=vinSel[k];
    const sec=document.createElement('div');sec.className='vsec'+(s.on?'':' off');
    sec.innerHTML='<div class="vrow"><div><div class="vt">'+g.titulo+'</div><div class="tsub">'+g.onde+'</div></div>'+
      '<div class="seg yn" role="group" aria-label="Vinheta de '+g.titulo.toLowerCase()+'"><button type="button" data-v="1" class="'+(s.on?'on':'')+'" aria-pressed="'+s.on+'">Sim</button><button type="button" data-v="0" class="'+(s.on?'':'on')+'" aria-pressed="'+!s.on+'">Não</button></div></div>';
    sec.querySelectorAll('.yn button').forEach(b=>b.onclick=()=>{s.on=b.dataset.v==='1';renderVins();vinSum();});
    if(s.on){
      if(k==='ab'){const tw=document.createElement('div');tw.style.marginTop='10px';
        tw.innerHTML='<label class="lab" for="vtit">Título da vinheta</label><textarea id="vtit" class="ltx" rows="2" style="margin-top:4px"></textarea>';
        const ta=tw.querySelector('textarea');ta.value=vinTitle;ta.oninput=()=>{vinTitle=ta.value;};sec.appendChild(tw);}
      const grid=document.createElement('div');grid.className='vars';
      g.itens.filter(match).forEach(v=>grid.appendChild(vinTile(v,s.id===v.id,()=>{s.id=v.id;renderVins();vinShow(g,v);})));
      if(!grid.children.length)grid.innerHTML='<div class="tsub">Nenhuma vinheta encontrada</div>';
      sec.appendChild(grid);
      const act=document.createElement('div');act.className='vact';
      act.innerHTML='<button type="button" class="tpl'+(s.pick?' on':'')+'" aria-expanded="'+s.pick+'">'+ICO_TPL+'Templates do servidor</button><button type="button" class="upl">'+ICO_UP+'Enviar vinheta</button>';
      act.querySelector('.tpl').onclick=()=>{s.pick=!s.pick;renderVins();};
      act.querySelector('.upl').onclick=()=>{vinTarget=k;$('vfile').value='';$('vfile').click();};
      sec.appendChild(act);
      if(s.pick){
        const pk=document.createElement('div');pk.className='vpick';
        const pool=vinPool[k].filter(v=>!g.itens.some(x=>x.id===v.id)).filter(match);
        pk.innerHTML='<div class="tsub">'+(pool.length?'Clique num template para usar neste vídeo':'Todos os templates de '+g.titulo.toLowerCase()+' já estão na lista')+'</div>';
        if(pool.length){const pg=document.createElement('div');pg.className='vars';
          pool.forEach(v=>pg.appendChild(vinTile(v,false,()=>{g.itens.push(v);s.id=v.id;s.pick=false;renderVins();vinShow(g,v);})));
          pk.appendChild(pg);}
        sec.appendChild(pk);
      }
    }else{const n=document.createElement('div');n.className='tsub';n.style.marginTop='8px';n.textContent='Este vídeo não terá vinheta de '+g.titulo.toLowerCase()+'.';sec.appendChild(n);}
    box.appendChild(sec);});
}
function vinSum(){}
$('vfile').onchange=async()=>{
  const f=$('vfile').files[0],k=vinTarget;if(!f||!k)return;
  const g=vinhetas[k],s=vinSel[k];
  const v={id:'up-'+Date.now(),n:f.name,uso:'Enviada por você',img:null,mogrt:/\.mogrt$/i.test(f.name)};
  g.itens.push(v);s.id=v.id;renderVins();
  if(!v.mogrt&&f.type.startsWith('video/')){const r=await frameFrom(f);if(r){v.img=r.thumb;renderVins();}}
  vinShow(g,v);
};
addEventListener('resize',()=>trilhas.forEach(drawWave));
var vid=null;let upToken=0,ready=false;
// ---- vídeo em partes (02/12): cada arquivo é uma "fonte"; todas vivem numa linha de tempo virtual única (T),
// uma depois da outra na ordem escolhida, com um intervalo entre elas. Falas, palavras, cortes e inserts usam T;
// só a prévia (PV) e a exportação traduzem T para (arquivo, tempo local). Trocar a ordem = mudar os offsets.
let fontes=[],PV=null;const GAP_PARTES=2;
function ordemPartes(){return fontes.map((f,i)=>i).sort((a,b)=>fontes[a].off-fontes[b].off);}
// parte de um tempo T: a primeira (na ordem) que ainda não terminou em T. Um T no intervalo entre duas partes (ex.: respiro
// antes da 1ª fala de uma parte que começa no 0 do arquivo) pertence à parte SEGUINTE, nunca ao fim da anterior.
function fonteDe(T){const o=ordemPartes();for(const i of o){const f=fontes[i];if(T<f.off+(f.dur||0)-0.03)return i;}return o[o.length-1]||0;}
function recalcOffsets(ordem){let acc=0;ordem.forEach(i=>{fontes[i].off=acc;acc+=(fontes[i].dur||0)+GAP_PARTES;});}
// o respiro de uma fala nunca sai do arquivo dela (nem antes do começo, nem depois do fim)
function limitesParte(it){const f=it&&it.parte!=null&&fontes[it.parte];return f?[f.off,f.off+(f.dur||1e9)]:[0,Infinity];}
function fimTotal(){return fontes.length?Math.max(...fontes.map(f=>f.off+(f.dur||0))):((vid&&vid.dur)||0);}
function prontoPrevia(){return fontes.length>0&&fontes.every(f=>f.ok);}
// intervalos entre as partes dentro de [a,b] (não contam como algo removido)
function gapsEntre(a,b){let g=0;const o=ordemPartes();for(let k=0;k<o.length-1;k++){const f=fontes[o[k]],ini=f.off+(f.dur||0),fim=fontes[o[k+1]].off;g+=Math.max(0,Math.min(b,fim)-Math.max(a,ini));}return g;}
// prévia com vários arquivos: um <video> por parte, só o da parte atual aparece; a interface lê e escreve o tempo T
function criarPV(els){return {els,a:0,
  get el(){return this.els[this.a];},
  get currentTime(){const f=fontes[this.a];return (f?f.off:0)+this.el.currentTime;},
  set currentTime(T){const i=fonteDe(T);this.trocar(i);const f=fontes[i],el=this.el;const loc=Math.max(0,Math.min(T-f.off,(f.dur||1e9)-0.02));
    if(el.readyState>=1)el.currentTime=loc;else el.addEventListener('loadedmetadata',()=>{el.currentTime=loc;},{once:true});},
  trocar(i){if(i===this.a||!this.els[i])return;const tocando=this.tocando||!this.el.paused,velho=this.a;this.el.pause();this.el.hidden=true;this.a=i;this.el.hidden=false;if(tocando)this.el.play().catch(()=>{});
    setTimeout(()=>preposicionarParte(velho),0);},
  // "tocando" = a pessoa mandou tocar e ainda não pausou: se o arquivo atual parar sozinho (fim do arquivo, troca de parte
  // que não começou), o playerStep segue para o próximo trecho, em qualquer parte, até o fim da última
  tocando:false,
  get paused(){return this.el.paused;},play(){this.tocando=true;return this.el.play();},pause(){this.tocando=false;this.el.pause();},
  get readyState(){return this.el.readyState;},addEventListener(ev,fn,o){this.el.addEventListener(ev,fn,o);}};}
// vídeo em partes: cada arquivo escondido fica parado no começo do 1º trecho dele, para a troca de parte ser imediata.
// Roda quando os trechos mudam (Cortes) e também sempre que uma parte sai de cena (vale em Cortes, Validação e Inserts:
// sem isso, depois de tocar uma vez, a parte ficava parada no fim e a próxima troca tinha atraso).
function preposicionarParte(i){if(!PV||i===PV.a)return;const el=PV.els[i],f=fontes[i];if(!el||!f||!el.paused)return;
  const r=ranges.find(x=>fonteDe(x.s)===i);if(!r)return;const loc=Math.max(0,r.s-f.off);
  if(el.readyState>=1){if(Math.abs(el.currentTime-loc)>0.05)el.currentTime=loc;}else el.addEventListener('loadedmetadata',()=>{if(PV&&PV.a!==i)el.currentTime=loc;},{once:true});}
function preposicionarPartes(){try{if(PV&&fontes.length>1)PV.els.forEach((el,i)=>preposicionarParte(i));}catch(e){}}
function ligarVideo(v,i){v.onclick=()=>{if(PV.paused&&!PV.tocando)tocar();else PV.pause();};v.onended=()=>fimDaParte(i);}
// ---- passagem fluida entre trechos da MESMA parte (05/12 noite, pedido do usuário: "delay nos intervalos") ----
// Medido: trocar de arquivo já era imediato (cada parte fica parada no começo do seu 1º trecho), mas pular um corte
// dentro do mesmo arquivo (o silêncio entre duas falas, palavras cortadas) congelava a imagem ~0,9 s enquanto o vídeo
// buscava o novo ponto. Agora um 2º <video> ("sombra") fica parado e escondido já no começo do próximo trecho; na
// passagem os dois trocam de papel (a sombra vira o vídeo da parte, o antigo vira a sombra) — sem busca, sem espera.
function sombraPreparar(){const S=PV&&PV.sombra;if(!S||!ranges.length)return;const a=PV.a,f=fontes[a];if(!f||!f.url)return;
  const r=emRange(PV.currentTime);if(!r)return;const n=ranges[ranges.indexOf(r)+1];
  if(!n||fonteDe(n.s)!==a||n.s-r.e<0.05)return;   // próximo trecho em outra parte (já fica pronta) ou emendado
  if(S.p===a&&S.alvo===n.s)return;
  const el=S.el;if(el.dataset.src!==f.url){el.src=f.url;el.dataset.src=f.url;}
  S.p=a;S.alvo=n.s;const loc=Math.max(0,n.s-f.off);
  const ir=()=>{if(S.el===el&&S.alvo===n.s)el.currentTime=loc;};if(el.readyState>=1)ir();else el.addEventListener('loadedmetadata',ir,{once:true});}
function sombraPronta(n){const S=PV&&PV.sombra;return !!S&&S.p===PV.a&&Math.abs((S.alvo==null?-9:S.alvo)-n.s)<1e-6&&S.el.readyState>=2&&!S.el.seeking;}
function sombraTrocar(){const S=PV.sombra,a=PV.a,velho=PV.els[a],novo=S.el;
  novo.muted=velho.muted;novo.volume=velho.volume;novo.playbackRate=velho.playbackRate;novo.style.cssText=velho.style.cssText;
  ligarVideo(novo,a);PV.els[a]=novo;novo.hidden=false;velho.pause();velho.hidden=true;velho.onended=null;
  S.el=velho;S.p=-1;S.alvo=null;novo._vq=null;
  if(PV.tocando)novo.play().catch(()=>{});}
// fim de um arquivo tocando: segue para o próximo trecho mantido (que pode estar em outra parte)
function fimDaParte(i){if(!PV||PV.a!==i)return;if(rowMode){rowMode=null;return;}const T=PV.currentTime;const n=ranges.find(r=>r.s>T+0.05);if(n){PV.currentTime=n.s;PV.play().catch(()=>{});}}
const ICO_CHECK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICO_UPL='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 11V2.8M4.8 6L8 2.8 11.2 6M2.5 13.5h11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICO_DOC='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h5.5L12.5 5.5V13.5H4z M6 8h4.5M6 10.5h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
function fmtDur(s){if(!isFinite(s)||s<=0)return '--';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');}
function fmtSize(b){return b>=1e9?(b/1e9).toFixed(1).replace('.',',')+' GB':Math.max(1,Math.round(b/1e6))+' MB';}
function probe(file){return new Promise(res=>{let done=false;const url=URL.createObjectURL(file);const fin_=r=>{if(!done){done=true;res(Object.assign({url},r));}};
  const v=document.createElement('video');v.muted=true;v.preload='metadata';v.playsInline=true;
  v.onerror=()=>fin_({ok:false});
  v.onloadedmetadata=()=>{if(!v.videoWidth){fin_({ok:false,dur:v.duration});return;}const d=v.duration||10;v.currentTime=Math.min(Math.max(1,d*.1),Math.max(0,d-.1));};
  v.onseeked=()=>{const base={ok:true,dur:v.duration,w:v.videoWidth,h:v.videoHeight};
    try{const c=document.createElement('canvas');c.width=640;c.height=Math.round(640*v.videoHeight/v.videoWidth);c.getContext('2d').drawImage(v,0,0,c.width,c.height);base.thumb=c.toDataURL('image/jpeg',.85);}catch(e){}
    fin_(base);};
  v.src=url;setTimeout(()=>fin_({ok:false}),20000);});}
let validado=false,modo='cut';
const ICO_CUT='<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="4.5" cy="11.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11.5" cy="11.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.8 10L12 2.5M10.2 10L4 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
let conferido=false;
// 05/12: ao chegar no Motion, a etapa Inserts ganha o ✓ no menu lateral
let moVisto=false;
const ICO_VAL='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h6M3 8h6M3 11.5h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M10 10.5l1.6 1.6 3-3.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function setProg(n){const p=$('prog'),bs=p.querySelectorAll('i'),N=bs.length;bs.forEach((x,i)=>x.classList.toggle('f',i<n));p.querySelector('span').textContent=Math.round(n/N*100)+'% · '+n+' de '+N+' concluídas';}
const ICO_MO='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l1.6 4.1 4.2.3-3.2 2.7 1 4.2L8 10.9l-3.6 2.2 1-4.2-3.2-2.7 4.2-.3z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function paintSteps(view){
  const up=$('st-up'),cu=$('st-cut'),va=$('st-val'),ed=$('st-ed'),mo=$('st-mo');
  mo.className=view==='mo'?'on':(conferido?'':'lock');mo.querySelector('.dot').innerHTML=ICO_MO;mo.toggleAttribute('aria-current',view==='mo');mo.setAttribute('aria-disabled',!conferido);
  up.className=view==='up'?'on':(ready?'done':'');up.querySelector('.dot').innerHTML=(ready&&view!=='up')?ICO_CHECK:ICO_UPL;
  cu.className=view==='cut'?'on':(validado?'done':(ready?'':'lock'));cu.querySelector('.dot').innerHTML=(validado&&view!=='cut')?ICO_CHECK:ICO_CUT;
  va.className=view==='val'?'on':(conferido?'done':(validado?'':'lock'));va.querySelector('.dot').innerHTML=(conferido&&view!=='val')?ICO_CHECK:ICO_VAL;
  if(view==='mo')moVisto=true;
  ed.className=view==='ed'?'on':(moVisto?'done':(conferido?'':'lock'));ed.querySelector('.dot').innerHTML=(moVisto&&view!=='ed')?ICO_CHECK:ICO_DOC;
  [[up,'up'],[cu,'cut'],[va,'val'],[ed,'ed']].forEach(([el,v])=>el.toggleAttribute('aria-current',view===v));
  cu.setAttribute('aria-disabled',!ready);va.setAttribute('aria-disabled',!validado);ed.setAttribute('aria-disabled',!conferido);
  const ok=$('okline');ok.textContent=ready?'✓ transcrição pronta':'aguardando o vídeo';ok.className='okline'+(ready?'':' wait');
}
function prevDefault(){
  if(prontoPrevia()){
    prev.innerHTML=fontes.map(()=>'<video data-main="1" playsinline preload="auto"></video>').join('');
    const els=[...prev.querySelectorAll('video')];
    els.forEach((v,i)=>{v.src=fontes[i].url;v.dataset.src=fontes[i].url;v.hidden=true;ligarVideo(v,i);v.addEventListener('loadedmetadata',()=>{try{calcRanges();}catch(e){}},{once:true});});
    PV=criarPV(els);const o=ordemPartes();PV.a=o[0];PV.el.hidden=false;aplicaEnqPrevia();
    // vídeo "sombra" (05/12 noite): fica parado, escondido, já no começo do PRÓXIMO trecho da mesma parte (ver sombraPreparar)
    const sb=document.createElement('video');sb.playsInline=true;sb.preload='auto';sb.hidden=true;sb.dataset.sombra='1';
    sb.onclick=()=>{if(PV.paused&&!PV.tocando)tocar();else PV.pause();};prev.appendChild(sb);PV.sombra={el:sb,p:-1,alvo:null};
    PV.currentTime=ranges.length?ranges[0].s:(fontes[o[0]].off||0);
    prevcap.textContent='Prévia editada · toca só os trechos mantidos no roteiro · '+fontes.map(f=>f.name).join(' + ');
  }
  else if(fontes.some(f=>f.proxying)){prev.innerHTML='<span class="play" aria-hidden="true"></span>';prevcap.textContent='Preparando a cópia leve da prévia (o formato da câmera não toca no navegador). Ela aparece aqui sozinha quando terminar.';}
  else{prev.innerHTML='<span class="play" aria-hidden="true"></span>';prevcap.textContent='Prévia do vídeo sem os cortes · clique numa miniatura do roteiro para ver o insert aqui';}
}
function go(view){
  if(view==='cut'&&!ready)return;
  if(view==='val'&&!validado)return;
  if((view==='ed'||view==='mo')&&!conferido)return;
  $('view-up').hidden=view!=='up';$('view-ed').hidden=view==='up';
  if(view!=='up'){
    modo=view;
    const ve=$('view-ed');
    if(ve.classList.contains('vertical')!==ehVertical()){ve.classList.toggle('vertical',ehVertical());arrumarLayout();}
    ve.classList.toggle('tem-video',fontes.some(f=>f.thumb||f.ok));
    ve.classList.toggle('modo-cortes',view==='cut');ve.classList.toggle('modo-validacao',view==='val');ve.classList.toggle('modo-edicao',view==='ed');ve.classList.toggle('modo-motion',view==='mo');
    $('edh1').textContent=view==='cut'?'Revise os cortes':view==='val'?'Valide com o roteiro':view==='mo'?'Insira os motions':'Escolha os inserts';
    $('edp').textContent=view==='mo'?'Selecione as palavras no roteiro e ao final clique no botão Gerar Motions com IA':view==='cut'?'Clique numa palavra para cortar só ela (ou arraste sobre várias). Clique no espaço vazio da fala para cortar a fala inteira.':view==='val'?'O texto já cortado comparado com o roteiro: o que faltou gravar, o que ficou diferente e o que foi dito a mais. O que você já cortou não aparece.':'Só o texto mantido nos cortes aparece aqui. Selecione palavras da fala (clique ou arraste) e clique em Buscar vídeo para procurar no banco com elas, ou use o + para enviar uma imagem ou vídeo do computador.';
    times();
    if(view==='val')pintaValidacao();else limparValidacao();
    $('bruto').textContent=fontes.length?fmtDur(fontes.reduce((a,f)=>a+(f.dur||0),0)):'2:41';
    renderPartes();
    if(!videoPrincipal())prevDefault();
    setTimeout(ajustaPrev,0);
    requestAnimationFrame(()=>trilhas.forEach(drawWave));
  }
  if(typeof motionEntrar==='function')try{motionEntrar(view==='mo');}catch(e){console.error(e);}
  paintSteps(view);setProg(ready?(moVisto?4:conferido?3:validado?2:1):0);
  try{pintaProcbar();}catch(e){}
}
const PSTEPS=[{t:'Lendo o vídeo',d:'duração, resolução e um frame'},{t:'Extraindo o áudio no navegador',d:'mono, 16 kHz'},{t:'Transcrevendo',d:'ElevenLabs Scribe'},{t:'Decupando com IA',d:'Claude sugere cortes e blocos'}];
const TAREFAS=new Map();
function tarefa(id,txt,pct,estado){if(txt==null)TAREFAS.delete(id);else TAREFAS.set(id,{txt,pct:Math.max(0,Math.min(100,pct||0)),estado:estado||''});pintaTarefas();}
// barra grande: média das 4 etapas do upload; o texto diz o que está rodando (e a cópia leve da prévia, se estiver sendo feita)
let procEstado=null;
// 05/12 (pedido do usuário): a mesma barra também aparece no topo do box da transcrição (#procbar2), na tela de upload
function pintaProcbar(){pintaProcbar1();const a=$('procbar'),b=$('procbar2');if(!a||!b)return;
  b.hidden=a.hidden||$('view-up').hidden;b.className=a.className+' mini';
  $('pbLabel2').textContent=$('pbLabel').textContent;$('pbPct2').textContent=$('pbPct').textContent;$('pbFill2').style.width=$('pbFill').style.width;}
function pintaProcbar1(){
  const box=$('procbar');if(!box)return;const e=procEstado;
  const pxs=[...TAREFAS.entries()].filter(([id,t])=>id.startsWith('px:')&&!t.estado);
  const noUpload=!$('view-up').hidden;
  if(!e){box.hidden=!(noUpload&&fontes.length);if(!box.hidden){$('pbLabel').textContent='Lendo os vídeos…';$('pbPct').textContent='';$('pbFill').style.width='0%';box.className='procbar';}return;}
  const st=e.states,pc=e.pct;let pct=st.reduce((a,s,i)=>a+(s==='ok'?100:(s==='run'||s==='err')?(pc[i]||0):0),0)/st.length;
  let txt,cls='';const iErr=st.indexOf('err'),iRun=st.indexOf('run');
  if(iErr>=0){txt=PSTEPS[iErr].t+': erro · veja os detalhes abaixo';cls='erro';}
  else if(iRun>=0){txt='Processando…';}
  else if(st.every(s=>s==='ok')){txt='✓ Pronto: pode ir para os cortes';cls='ok';pct=100;}
  else txt=(fontes.length>1?'Vídeos lidos':'Vídeo lido')+' · confira e clique em Enviar';
  // a cópia leve da prévia também conta como processamento (sem detalhar)
  if(pxs.length&&cls!=='erro'&&iRun<0&&st.every(s=>s==='ok')){txt='Processando…';cls='';}
  box.className='procbar '+cls;$('pbLabel').textContent=txt;$('pbPct').textContent=Math.round(pct)+'%';$('pbFill').style.width=pct+'%';
  box.hidden=!(noUpload||iRun>=0||iErr>=0||pxs.length);
}
function pintaTarefas(){pintaProcbar();const b=$('tarefas');if(!b)return;b.hidden=true;return;
  b.innerHTML=[...TAREFAS.values()].map(t=>'<div class="tarefa '+t.estado+'" title="'+esc(t.txt)+'"><span>'+esc(t.txt)+(t.estado?'':' · '+Math.round(t.pct)+'%')+'</span><span class="tb"><i style="width:'+t.pct+'%"></i></span></div>').join('');}
function procRender(states,pct,msgs){
  msgs=msgs||[];
  // a lista das 4 etapas fica escondida; no topo aparece uma barrinha por etapa em andamento. Se der erro, a lista aparece.
  PSTEPS.forEach((s,i)=>{const id='up'+i,stt=states[i];
    if(stt==='run')tarefa(id,s.t,pct[i]);else if(stt==='err')tarefa(id,s.t+': erro (veja abaixo)',100,'erro');else tarefa(id,null);});
  $('proc').hidden=!states.includes('err');
  procEstado={states:states.slice(),pct:pct.slice(),msgs:msgs.slice()};pintaProcbar();
  $('proc').innerHTML=PSTEPS.map((s,i)=>{const stt=states[i];const right=stt==='ok'?(msgs[i]||'pronto'):stt==='run'?Math.round(pct[i])+'%':stt==='err'?'erro':'';
    return '<li class="'+stt+'"><span class="pd">'+(stt==='ok'?'✓':stt==='err'?'!':(i+1))+'</span><span>'+s.t+' <small>· '+(i===2?s.d+' · '+$('lang2').value:s.d)+'</small></span><small>'+esc(right)+'</small><span class="bar"><i style="width:'+(stt==='err'?100:pct[i])+'%"></i></span>'+(stt==='err'&&msgs[i]?'<small class="perr">'+esc(msgs[i])+'</small>':'')+'</li>';}).join('');
}
let lastFiles=null;
// impressão digital do arquivo: SHA-256 de 3 trechos de 64 KB (a 25%, 50% e 75% do arquivo), 16 primeiros dígitos hex.
// O servidor (abrir_plataforma.ps1, Assinatura-Arquivo) calcula igual para achar o arquivo certo no PC.
const ASSIN_POS=[0.25,0.5,0.75],ASSIN_TAM=65536;
async function assinaturaArquivo(file){
  if(!file||!crypto.subtle)return '';const n=file.size,L=Math.min(ASSIN_TAM,n),partes=[];
  for(const p of ASSIN_POS){const o=Math.min(Math.floor(n*p),Math.max(0,n-L));partes.push(new Uint8Array(await file.slice(o,o+L).arrayBuffer()));}
  const tudo=new Uint8Array(partes.reduce((a,b)=>a+b.length,0));let k=0;partes.forEach(b=>{tudo.set(b,k);k+=b.length;});
  const h=new Uint8Array(await crypto.subtle.digest('SHA-256',tudo));return [...h.slice(0,8)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function extrairAudio(file,onP){
  const M=window.Mediabunny;if(!M)throw new Error('A biblioteca de áudio não carregou. Confira a internet e recarregue a página.');
  const input=new M.Input({formats:M.ALL_FORMATS,source:new M.BlobSource(file)});
  const info={};
  try{info.dur=await input.computeDuration();}catch(e){}
  try{const v=await input.getPrimaryVideoTrack();if(v){info.w=await v.getDisplayWidth();info.h=await v.getDisplayHeight();try{info.fps=(await v.computeFrameRateMetrics()).bestGuessFrameRate;}catch(e){}}}catch(e){}
  const a=await input.getPrimaryAudioTrack();if(!a)throw new Error('O arquivo não tem faixa de áudio.');
  const output=new M.Output({format:new M.WavOutputFormat(),target:new M.BufferTarget()});
  const conv=await M.Conversion.init({input,output,video:{discard:true},audio:{codec:'pcm-s16',numberOfChannels:1,sampleRate:16000},tracks:'primary'});
  if(!conv.isValid)throw new Error('Não deu para extrair o áudio: '+conv.discardedTracks.map(d=>d.reason).join(', '));
  conv.onProgress=p=>onP(p);
  await conv.execute();
  if(!output.target.buffer)throw new Error('A extração do áudio não terminou.');
  return {buf:output.target.buffer,info};
}
async function makePreview(file,onP){
  const M=window.Mediabunny;
  const W=960,H=540;
  let fmt='mp4',vcodec='avc',acodec='aac';
  try{
    const vOk=await M.canEncodeVideo('avc',{width:W,height:H});
    const aOk=await M.canEncodeAudio('aac',{numberOfChannels:2,sampleRate:48000});
    if(!vOk||!aOk){fmt='webm';vcodec='vp9';acodec='opus';}
  }catch(e){fmt='webm';vcodec='vp9';acodec='opus';}
  const input=new M.Input({formats:M.ALL_FORMATS,source:new M.BlobSource(file)});
  const output=new M.Output({format:fmt==='mp4'?new M.Mp4OutputFormat({fastStart:'in-memory'}):new M.WebMOutputFormat(),target:new M.BufferTarget()});
  const conv=await M.Conversion.init({input,output,tracks:'primary',
    video:{height:H,codec:vcodec,bitrate:1.2e6,keyFrameInterval:1},
    audio:{codec:acodec,numberOfChannels:2,sampleRate:48000,bitrate:96e3}});
  if(!conv.isValid)throw new Error(conv.discardedTracks.map(d=>d.reason).join(', '));
  conv.onProgress=p=>onP(p);
  await conv.execute();
  return new File([output.target.buffer],'previa.'+fmt,{type:fmt==='mp4'?'video/mp4':'video/webm'});
}
function iniciarProxy(f,tk){
  const px=t=>{f.pxmsg=t;pintaFontes();};f.proxying=true;px('Preparando uma cópia leve para a prévia: 0%');
  const tid='px:'+f.name;tarefa(tid,'Cópia leve · '+f.name,0);
  makePreview(f.file,p=>{if(tk===upToken){px('Preparando uma cópia leve para a prévia: '+Math.round(p*100)+'%');tarefa(tid,'Cópia leve · '+f.name,p*100);}})
    .then(async arq=>{
      if(tk!==upToken)return;
      const r=await probe(arq);
      f.url=r.url;f.ok=r.ok;f.proxy=true;if(!f.thumb&&r.thumb)f.thumb=r.thumb;
      px(r.ok?'✓ Cópia leve da prévia pronta ('+fmtSize(arq.size)+')':'A cópia leve foi criada, mas o navegador não conseguiu abri-la.');
      if(!$('view-ed').hidden&&prontoPrevia())prevDefault();
    })
    .catch(e=>{if(tk===upToken){px('Não deu para criar a cópia leve da prévia: '+(e.message||e));tarefa(tid,'Cópia leve falhou · '+f.name,100,'erro');setTimeout(()=>tarefa(tid,null),8000);}})
    .finally(()=>{f.proxying=false;if(TAREFAS.has(tid)&&TAREFAS.get(tid).estado!=='erro')tarefa(tid,null);});
}
// lista dos vídeos enviados (uma linha por parte), com troca de ordem antes de enviar
let fonteSel=null;
function pintaFontes(){
  const box=$('flist');if(!box)return;const N=fontes.length,podeMover=N>1&&!ready&&!$('enviar').hidden&&!$('enviar').disabled;
  if(!fontes.includes(fonteSel))fonteSel=fontes[0]||null;
  box.innerHTML=fontes.map((f,i)=>'<div class="fcard'+(f===fonteSel?' sel':'')+'" data-i="'+i+'" title="Clique para ajustar o enquadramento"><div class="fthumb">'+(f.thumb?'<img alt="" src="'+f.thumb+'">':(f.ok===false?'O navegador não exibe este formato. A prévia usará uma cópia leve.':'lendo…'))+'</div>'
    +'<div style="min-width:0">'+(N>1?'<div class="fparte">Parte '+(i+1)+'</div>':'')+'<div class="fname" title="'+esc(f.name)+'">'+esc(f.name)+'</div>'
    +'<div class="fmeta">'+[fmtSize(f.size),f.dur>0?fmtDur(f.dur):null,f.w?f.w+'×'+f.h:null].filter(Boolean).join(' · ')+'</div>'
    +(f.pxmsg?'<div class="fmeta">'+esc(f.pxmsg)+'</div>':'')+'</div>'
    +(podeMover?'<div class="fmove"><button type="button" data-m="'+i+'" data-d="-1" title="Para antes"'+(i===0?' disabled':'')+'>←</button><button type="button" data-m="'+i+'" data-d="1" title="Para depois"'+(i===N-1?' disabled':'')+'>→</button></div>':'')+'</div>').join('');
  box.querySelectorAll('[data-m]').forEach(b=>b.onclick=e=>{e.stopPropagation();const i=+b.dataset.m,j=i+(+b.dataset.d);if(j<0||j>=N)return;[fontes[i],fontes[j]]=[fontes[j],fontes[i]];vid=fontes[0];pintaFontes();});
  box.querySelectorAll('.fcard').forEach(c=>c.onclick=()=>{fonteSel=fontes[+c.dataset.i];pintaFontes();});
  if(podeMover)arrastavel(box,'.fcard',(de,para)=>{const [x]=fontes.splice(de,1);fontes.splice(para,0,x);vid=fontes[0];pintaFontes();});
  const tot=fontes.reduce((a,f)=>a+(f.dur||0),0);
  $('flinfo').textContent=N>1?N+' partes · '+fmtDur(tot)+' no total · a ordem também pode ser trocada na etapa Cortes':'';
  pintaEnq();
}
// ---- enquadramento (02/12): zoom e posição de cada vídeo dentro do quadro final ----
// f.enq = {z, ox, oy}: z = zoom sobre o "preencher o quadro" (1 = preenche sem faixas), ox/oy = deslocamento do centro em
// frações da largura/altura do quadro. A prévia usa o mesmo cálculo (CSS) e o XML vira Escala/Posição do Movimento.
function quadroFinal(){return ehVertical()?{w:1080,h:1920}:{w:1920,h:1080};}
// padrão sempre 100% e centralizado (pedido do usuário em 02/12; antes o 4K vinha em 113% deslocado como no template)
function enqPadrao(f){return {z:1,ox:0,oy:0};}
function enqDe(f){if(!f.enq)f.enq=enqPadrao(f);return f.enq;}
function enqLimites(f,z){const Q=quadroFinal(),ar=(f.w||16)/(f.h||9),qa=Q.w/Q.h;
  const rw=z*Math.max(1,ar/qa),rh=z*Math.max(1,qa/ar);return {x:Math.max(0,(rw-1)/2),y:Math.max(0,(rh-1)/2)};}
function enqLimpa(f){const e=enqDe(f),l=enqLimites(f,e.z);e.ox=Math.max(-l.x,Math.min(l.x,e.ox));e.oy=Math.max(-l.y,Math.min(l.y,e.oy));}
function enqCSS(f){const e=enqDe(f);return 'translate('+(e.ox*100).toFixed(3)+'%,'+(e.oy*100).toFixed(3)+'%) scale('+e.z.toFixed(4)+')';}
function aplicaEnqPrevia(){if(!PV)return;PV.els.forEach((el,i)=>{const f=fontes[i];if(!f)return;el.style.objectFit='cover';el.style.transform=enqCSS(f);});}
function pintaEnq(){
  const box=$('enq');if(!box)return;const f=fonteSel;
  if(!f||!(f.thumb||f.ok)){box.hidden=true;return;}
  box.hidden=false;const Q=quadroFinal(),e=enqDe(f);
  const naJanela=!!box.closest('dialog');
  box.classList.toggle('empilha',!naJanela&&Q.w>=Q.h);
  // o editor é montado uma vez por arquivo; o tamanho é calculado à parte (tamEnq), depois que ele já está na tela.
  // Antes o tamanho entrava na chave: calculado com o editor ainda escondido, dava um valor e logo depois outro, e o
  // editor inteiro era remontado (vídeo recarregando) = o "pulo" de tamanho com atraso (02/12)
  if(box.dataset.f!==f.name+'|'+f.size+'|'+Q.w){
    box.dataset.f=f.name+'|'+f.size+'|'+Q.w;box.style.visibility='hidden';
    box.innerHTML='<div class="enqcol"><div class="enqstage">'+(f.ok&&f.url?'<video muted playsinline preload="auto"></video>':'<img alt="">')+'<div class="grade"></div></div>'
      +(f.ok&&f.url?'<div class="tline enqtl" tabindex="0" role="slider" aria-label="Escolher o quadro do vídeo para o enquadramento"><div class="truler"></div><div class="tl"></div><div class="tneedle"><span class="thead"></span><span class="ttip"></span></div></div>':'')+'</div>'
      +'<div class="enqside"><div class="enqtop"><span class="lab">Enquadramento</span><span class="enqmsg" data-msg></span></div><h3></h3><div class="tsub">Arraste a imagem para posicionar e use o zoom. É como o vídeo vai aparecer na prévia e no XML (quadro final '+(Q.h>Q.w?'vertical 9:16':'horizontal 16:9')+').</div>'
      +'<div class="enqrow">Zoom <input type="range" min="100" max="300" step="1" data-z><b data-zv></b></div>'
      +'<div class="enqbtns"><button type="button" data-a="centro">Centralizar</button><button type="button" data-a="padrao">Voltar ao padrão</button>'+(fontes.length>1?'<button type="button" data-a="todas">Aplicar a todas as partes</button>':'')+'</div>'
      +'<button type="button" class="btnp enqaplicar" data-a="aplicar">Aplicar enquadramento</button>'
      +'</div>';
    // o vídeo do editor NUNCA toca: só pula para o quadro da agulha. Um 4K rodando aqui disputava o decodificador com a
    // prévia das outras etapas e a imagem da prévia congelava (02/12). A agulha embaixo escolhe o quadro de base.
    const m=box.querySelector('.enqstage video,.enqstage img');
    if(m.tagName==='IMG')m.src=f.thumb||'';else{m.src=f.url;montaTimelineEnq(box,f,m);}
    const st=box.querySelector('.enqstage');let ini=null;
    st.onpointerdown=ev=>{ini={x:ev.clientX,y:ev.clientY,ox:enqDe(fonteSel).ox,oy:enqDe(fonteSel).oy};st.setPointerCapture(ev.pointerId);st.classList.add('arrasta');};
    st.onpointermove=ev=>{if(!ini)return;const e2=enqDe(fonteSel);e2.ox=ini.ox+(ev.clientX-ini.x)/st.clientWidth;e2.oy=ini.oy+(ev.clientY-ini.y)/st.clientHeight;enqLimpa(fonteSel);enqAtualiza();};
    st.onpointerup=st.onpointercancel=()=>{ini=null;st.classList.remove('arrasta');};
    st.onwheel=ev=>{ev.preventDefault();const e2=enqDe(fonteSel);e2.z=Math.max(1,Math.min(3,e2.z*(ev.deltaY<0?1.04:1/1.04)));enqLimpa(fonteSel);enqAtualiza();};
    box.querySelector('[data-z]').oninput=ev=>{const e2=enqDe(fonteSel);e2.z=+ev.target.value/100;enqLimpa(fonteSel);enqAtualiza();};
    box.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a,e2=enqDe(fonteSel);
      if(a==='aplicar'){
        if(box.closest('dialog')){enqAplicado=true;fecharEnq(true);return;}
        // etapa 1: o ajuste já vale ao mexer; o botão confirma, marca como aplicado e pisca o quadrinho
        fonteSel.enqOk=Object.assign({},e2);const i=fontes.indexOf(fonteSel),c=document.querySelectorAll('#flist .fcard')[i];
        if(c){c.classList.remove('pisca');void c.offsetWidth;c.classList.add('pisca');}enqAtualiza();return;}
      if(a==='centro'){e2.ox=0;e2.oy=0;}else if(a==='padrao')fonteSel.enq=enqPadrao(fonteSel);
      else if(a==='todas'){fontes.forEach(o=>{if(o!==fonteSel){o.enq={z:e2.z,ox:e2.ox,oy:e2.oy};enqLimpa(o);}});
        // confirmação: os quadrinhos piscam e o botão mostra que foi aplicado
        b.textContent='✓ Aplicado a todas';setTimeout(()=>{if(b.isConnected)b.textContent='Aplicar a todas as partes';},2500);
        document.querySelectorAll('#flist .fcard').forEach(c=>{c.classList.remove('pisca');void c.offsetWidth;c.classList.add('pisca');});}
      enqLimpa(fonteSel);enqAtualiza();});
  }
  box.querySelector('h3').textContent=(fontes.length>1?'Parte '+(fontes.indexOf(f)+1)+' · ':'')+f.name;
  // "Trocar vídeos" fica no editor, embaixo da explicação (etapa 1). Na janela das etapas 2–4 ele volta para o rodapé da etapa 1.
  const tr=$('trocar'),lado=box.querySelector('.enqside');
  if(tr&&lado){if(naJanela){const ft=document.querySelector('#upfile .fltools');if(ft&&tr.parentNode!==ft)ft.appendChild(tr);}
    else if(tr.parentNode!==lado){tr.classList.add('enqtrocar');lado.appendChild(tr);}}
  enqAtualiza();tamEnq();
}
// tamanho do quadro do editor. Só mede com o editor já na tela; se ainda não está (etapa 1 aparecendo, janela abrindo),
// tenta de novo logo em seguida. O editor fica invisível até ter o tamanho certo, então não aparece "pulando".
let tamEnqTimer=null;
function tamEnq(tent){
  const box=$('enq');if(!box||box.hidden)return;const st=box.querySelector('.enqstage'),col=box.querySelector('.enqcol');if(!st||!col)return;
  clearTimeout(tamEnqTimer);
  if(!box.getClientRects().length||!box.parentElement.clientWidth){if((tent||0)<40)tamEnqTimer=setTimeout(()=>tamEnq((tent||0)+1),25);return;}
  const Q=quadroFinal(),naJanela=!!box.closest('dialog');let altura,largura;
  // na janela (etapas 2–4) o quadro é bem maior: ocupa quase toda a tela, deixando a coluna dos controles à direita
  if(naJanela){const maxW=Math.min(innerWidth*0.92,1500)-360,maxH=innerHeight*0.78-(Q.h>Q.w?70:110);
    altura=Math.min(maxH,maxW*Q.h/Q.w);largura=Math.round(altura*Q.w/Q.h);altura=Math.round(altura);}
  else{// etapa 1: horizontal ocupa a largura da coluna (controles embaixo); vertical fica alto com os controles ao lado
    const disp=Math.max(320,box.parentElement.clientWidth-30);
    if(Q.h>Q.w){altura=Math.round(Math.min(560,Math.max(380,innerHeight*0.6)));largura=Math.round(altura*Q.w/Q.h);}
    // altura limitada para caber na tela junto com a timeline, os controles e os quadrinhos dos vídeos embaixo (~520 px)
    // 05/12 (pedido do usuário): mesmo tamanho do preview das etapas 2–5 (a mesma conta do CSS de .modo-cortes .left .prev)
    else{const baixa=innerHeight<=820&&innerWidth>=1101,maxH=baixa?Math.min(Math.max(110,innerHeight-800),innerHeight*0.40):Math.min(Math.max(160,innerHeight-760),innerHeight*0.56);
      largura=Math.round(Math.min(disp,maxH*Q.w/Q.h));altura=Math.round(largura*Q.h/Q.w);}}
  col.style.width=largura+'px';st.style.width=largura+'px';st.style.height=altura+'px';
  // 05/12 (pedido do usuário): os quadrinhos dos vídeos embaixo nunca podem ficar cortados — se passarem do fim da
  // tela, o quadro do enquadramento encolhe o que faltar (mínimo 160 px de altura)
  if(!naJanela&&Q.w>=Q.h){const fl=$('flist');
    if(fl&&fl.offsetParent&&fl.children.length){let y=fl.getBoundingClientRect().bottom+scrollY;
      for(let p=fl.parentElement;p;p=p.parentElement){if(/(auto|scroll)/.test(getComputedStyle(p).overflowY))y+=p.scrollTop;}
      const passa=y-(innerHeight-14);
      if(passa>0&&altura>160){altura=Math.max(160,altura-passa);largura=Math.round(altura*Q.w/Q.h);
        col.style.width=largura+'px';st.style.width=largura+'px';st.style.height=altura+'px';}}}
  const tln=box.querySelector('.enqtl');if(tln&&tln._regua)tln._regua();
  box.style.visibility='';
}
// 5 quadros parados do vídeo (10, 30, 50, 70 e 90% da duração), tirados uma vez por arquivo com um <video> temporário
// que é descartado logo depois. Guardados em f.quadros; f.quadroSel = qual está de base no editor (padrão: o do meio).
const QUADROS_POS=[0.1,0.3,0.5,0.7,0.9];
function quadrosDe(f){
  if(f.quadros)return Promise.resolve(f.quadros);if(f._qp)return f._qp;
  if(!(f.ok&&f.url))return Promise.resolve(null);
  f._qp=new Promise(res=>{const v=document.createElement('video');v.muted=true;v.preload='auto';v.playsInline=true;const out=[];let k=0;
    const fim=r=>{try{v.removeAttribute('src');v.load();}catch(e){}f._qp=null;if(r&&r.length)f.quadros=r;res(r);};
    const prox=()=>{if(k>=QUADROS_POS.length){fim(out);return;}const d=v.duration||f.dur||10;v.currentTime=Math.min(d-0.05,Math.max(0,d*QUADROS_POS[k]));};
    v.onseeked=()=>{try{const c=document.createElement('canvas'),W=Math.min(1280,v.videoWidth||1280);c.width=W;c.height=Math.round(W*(v.videoHeight||9)/(v.videoWidth||16));
      c.getContext('2d').drawImage(v,0,0,c.width,c.height);out.push({t:v.currentTime,src:c.toDataURL('image/jpeg',.85)});}catch(e){}k++;prox();};
    v.onerror=()=>fim(out);v.onloadedmetadata=prox;setTimeout(()=>fim(out),30000);v.src=f.url;});
  return f._qp;
}
// linha do tempo do editor (mesmo visual das outras etapas: régua, faixa e agulha com o tempo). A faixa mostra a tira de
// quadros do vídeo (quadrosDe). Arrastar a agulha só reposiciona o <video> parado; seeks em fila (um de cada vez) para o
// 4K não engasgar. f.enqT = tempo do quadro de base (padrão: metade do vídeo).
function montaTimelineEnq(box,f,v){
  const tln=box.querySelector('.enqtl');if(!tln)return;
  const D=()=>v.duration||f.dur||0;let busy=false,pend=null;
  const seek=t=>{if(busy){pend=t;return;}busy=true;v.currentTime=t;};
  v.onseeked=()=>{busy=false;if(pend!=null){const t=pend;pend=null;seek(t);}};
  const pinta=t=>{const d=D();const p=d?Math.min(1,Math.max(0,t/d)):0;const n=tln.querySelector('.tneedle');n.style.left=(p*100)+'%';
    n.classList.toggle('borda-esq',p<0.06);n.classList.toggle('borda-dir',p>0.94);tln.querySelector('.ttip').textContent=fmtAg(t);
    tln.setAttribute('aria-valuenow',Math.round(t));tln.setAttribute('aria-valuemax',Math.round(d));};
  const ir=t=>{const d=D();if(!d)return;t=Math.min(d-0.05,Math.max(0,t));f.enqT=t;pinta(t);seek(t);};
  const regua=()=>{const d=D(),r=tln.querySelector('.truler');if(!d||!r)return;const W=tln.offsetWidth||800;
    const passos=[1,2,5,10,15,30,60,120,300,600];const step=passos.find(s=>s>=d/8)||1200,minor=step/5;let h='';
    for(let k=0;k<=Math.round(d/minor);k++){const x=k*minor;if(x>d)break;const mj=Math.abs(x/step-Math.round(x/step))<1e-6,left=x/d*100;
      h+='<i class="'+(mj?'mj':'')+'" style="left:'+left+'%"></i>';if(mj&&left/100*W+38<=W)h+='<b style="left:'+left+'%">'+(x<60?Math.round(x)+'s':fmtT(x))+'</b>';}
    r.innerHTML=h;};
  const tira=()=>{const tl=tln.querySelector('.tl');if(!tl)return;
    if(!f.quadros){tl.classList.add('carregando');quadrosDe(f).then(()=>{if(tl.isConnected){tl.classList.remove('carregando');if(f.quadros)tira();}});return;}
    tl.innerHTML=f.quadros.map((q,i)=>'<span class="enqfr" style="left:'+(i/f.quadros.length*100)+'%;width:'+(100/f.quadros.length)+'%;background-image:url('+q.src+')"></span>').join('');};
  tln._regua=regua;
  const iniciar=()=>{regua();tira();ir(f.enqT!=null?f.enqT:D()/2);};
  if(v.readyState>=1)iniciar();else v.addEventListener('loadedmetadata',iniciar,{once:true});
  let drag=false;
  const porX=e=>{const r=tln.querySelector('.tl').getBoundingClientRect();ir(Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*D());};
  tln.onpointerdown=e=>{drag=true;tln.setPointerCapture(e.pointerId);tln.classList.add('arrastando');porX(e);};
  tln.onpointermove=e=>{if(drag)porX(e);};
  tln.onpointerup=tln.onpointercancel=()=>{drag=false;tln.classList.remove('arrastando');};
  tln.onkeydown=e=>{const fr=1/((vid&&vid.fps)||29.97),d={ArrowRight:e.shiftKey?5:fr,ArrowLeft:e.shiftKey?-5:-fr,Home:-1e9,End:1e9}[e.key];
    if(d==null)return;e.preventDefault();ir((f.enqT||0)+d);};
}
function enqAtualiza(){
  const box=$('enq'),f=fonteSel;if(!box||!f||box.hidden)return;const e=enqDe(f);
  const m=box.querySelector('video,img');if(m)m.style.transform=enqCSS(f);
  const ap=box.querySelector('.enqaplicar');
  if(ap&&!box.closest('dialog')){const k=f.enqOk,ok=k&&Math.abs(k.z-e.z)<1e-3&&Math.abs(k.ox-e.ox)<1e-3&&Math.abs(k.oy-e.oy)<1e-3;
    ap.classList.toggle('feito',!!ok);ap.textContent=ok?'✓ Enquadramento aplicado':'Aplicar enquadramento';}
  const z=box.querySelector('[data-z]');if(z)z.value=Math.round(e.z*100);const zv=box.querySelector('[data-zv]');if(zv)zv.textContent=Math.round(e.z*100)+'%';
  // linha de situação: diz se todas as partes estão com este mesmo enquadramento
  const msg=box.querySelector('[data-msg]');
  if(msg){const N=fontes.length,iguais=fontes.filter(o=>{const q=enqDe(o);return Math.abs(q.z-e.z)<1e-3&&Math.abs(q.ox-e.ox)<1e-3&&Math.abs(q.oy-e.oy)<1e-3;}).length;
    msg.className='enqmsg'+(N>1&&iguais===N?' ok':'');
    msg.textContent=N<2?'':iguais===N?'✓ Mesmo enquadramento em todas as '+N+' partes':(iguais>1?iguais+' de '+N+' partes com este enquadramento':'Só esta parte está com este enquadramento');}
  aplicaEnqPrevia();
}
// Cortes: ordem das partes; trocar a ordem desloca os tempos de cada parte e reordena o roteiro (vale para as outras etapas)
function renderPartes(){
  const box=$('partes');if(!box)return;
  if(fontes.length<2){box.hidden=true;return;}
  box.hidden=false;const o=ordemPartes();
  // quadrinhos na ordem atual: arrastar para reordenar (ou usar ← →)
  box.innerHTML='<div class="lab">Ordem das partes · arraste para reordenar</div><div class="ptiles">'+o.map((i,k)=>'<div class="ptile" data-k="'+k+'" title="'+esc(fontes[i].name)+'">'
    +'<div class="pth">'+(fontes[i].thumb?'<img alt="" src="'+fontes[i].thumb+'">':'')+'</div>'
    +'<b>Parte '+(i+1)+'</b><span>'+esc(fontes[i].name)+'</span><small>'+fmtDur(fontes[i].dur)+'</small>'
    +'<div class="pmv"><button type="button" data-d="-1" title="Mover para antes"'+(k===0?' disabled':'')+'>←</button><button type="button" data-d="1" title="Mover para depois"'+(k===o.length-1?' disabled':'')+'>→</button></div></div>').join('')+'</div>';
  const mover=(de,para)=>{if(de===para||para<0||para>=o.length)return;const n=o.slice();const [x]=n.splice(de,1);n.splice(para,0,x);aplicarOrdem(n);};
  box.querySelectorAll('.ptile button').forEach(b=>b.onclick=e=>{e.stopPropagation();const k=+b.closest('.ptile').dataset.k;mover(k,k+(+b.dataset.d));});
  arrastavel(box.querySelector('.ptiles'),'.ptile',mover);
}
// arrastar e soltar para reordenar quadrinhos (upload e Cortes): onMove(de, para) com as posições na lista
function arrastavel(cont,sel,onMove){
  if(!cont)return;let de=null;
  cont.querySelectorAll(sel).forEach((el,k)=>{el.draggable=true;
    el.addEventListener('dragstart',e=>{de=k;el.classList.add('arrastando');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(k));}catch(x){}});
    el.addEventListener('dragend',()=>{el.classList.remove('arrastando');cont.querySelectorAll('.alvo').forEach(x=>x.classList.remove('alvo'));});
    el.addEventListener('dragover',e=>{if(de==null)return;e.preventDefault();e.dataTransfer.dropEffect='move';cont.querySelectorAll('.alvo').forEach(x=>x!==el&&x.classList.remove('alvo'));if(k!==de)el.classList.add('alvo');});
    el.addEventListener('dragleave',()=>el.classList.remove('alvo'));
    el.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();const d=de;de=null;el.classList.remove('alvo');if(d!=null&&d!==k)onMove(d,k);});
  });
}
function aplicarOrdem(ordem){
  const antes=fontes.map(f=>f.off);recalcOffsets(ordem);const d=fontes.map((f,i)=>f.off-antes[i]);
  items.forEach(it=>{if(it.type!=='row'||it.parte==null)return;const dd=d[it.parte];if(!dd)return;
    it.start+=dd;it.end+=dd;(it.words||[]).forEach(w=>{w.s+=dd;w.e+=dd;});if(it.v&&it.v.ini!=null){it.v.ini+=dd;it.v.fim+=dd;}});
  // blocos acompanham a parte da fala que vem logo depois deles
  const chave=new Array(items.length);let prox=null;
  for(let k=items.length-1;k>=0;k--){const it=items[k];if(it.type==='row'&&it.parte!=null)prox=it.parte;chave[k]=(it.type==='row'&&it.parte!=null)?it.parte:(prox!=null?prox:ordem[0]);}
  const pos=new Map(ordem.map((p,i)=>[p,i]));
  const lista=items.map((it,k)=>({it,k,p:pos.has(chave[k])?pos.get(chave[k]):0})).sort((a,b)=>a.p-b.p||a.k-b.k).map(x=>x.it);
  // o 1º bloco (abertura) continua no topo do roteiro, em vez de criar um segundo "Início"
  const primeiroBloco=items.find(x=>x.type==='band');
  items.splice(0,items.length,...lista);
  if(items.length&&items[0].type!=='band'){if(primeiroBloco){items.splice(items.indexOf(primeiroBloco),1);items.unshift(primeiroBloco);}else items.unshift(B('Início',null));}
  render();renderPartes();
  const v=videoPrincipal();if(v){v.pause();rowMode=null;v.currentTime=ranges.length?ranges[0].s:0;}
}
const LANGMAP={'PT-BR':'pt','EN':'en','ES':'es'};
function nFalantes(){const b=document.querySelector('#spk button.on');return b?+b.dataset.v:1;}
// motor da ElevenLabs escolhido na etapa 1 (seletor "Motor da transcrição", salvo em localStorage ct-motor)
const MOTORES={scribe_v3:'Scribe v3',scribe_v2:'Scribe v2',scribe_v1:'Scribe v1'};
function motorAtual(){try{const m=localStorage.getItem('ct-motor');if(MOTORES[m])return m;}catch(e){}return 'scribe_v2';}
async function transcrever(buf,model){
  const fd=new FormData();const escolhido=motorAtual();
  fd.append('model_id',model||escolhido);
  fd.append('file',new Blob([buf],{type:'audio/wav'}),'audio.wav');
  const lc=LANGMAP[$('lang2').value];if(lc)fd.append('language_code',lc);
  const n=nFalantes();fd.append('diarize',n>1?'true':'false');if(n===2)fd.append('num_speakers','2');
  fd.append('timestamps_granularity','word');fd.append('tag_audio_events','true');
  const r=await fetch('https://api.elevenlabs.io/v1/speech-to-text',{method:'POST',headers:{'xi-api-key':keyVals.elevenlabs},body:fd});
  if(!r.ok){const t=await r.text();if(r.status===422&&!model&&escolhido!=='scribe_v1'&&/model/i.test(t))return transcrever(buf,escolhido==='scribe_v3'?'scribe_v2':'scribe_v1');throw new Error('ElevenLabs respondeu '+r.status+': '+t.slice(0,240));}
  return r.json();
}
// Trechos (falas) que vão para a decupagem da IA e viram as linhas do roteiro.
// Versão 2 (05/12, pedido do usuário): a fala só termina em ponto final ou dois-pontos (e também ? ! …), para os blocos
// e as legendas ficarem organizados por frase. Exceções de segurança: troca de falante; pausa longa (> 1,5 s, quase
// sempre uma tomada abandonada); frase muito longa (≥ 45 palavras quebra na próxima vírgula; ≥ 80 quebra de qualquer jeito).
// A versão 1 (pausa > 0,7 s, 28 palavras) fica para abrir decupagens antigas (Vídeo Teste salvo antes).
const SEG_VERSAO=2;
function segmentar(words,ver){
  ver=ver||SEG_VERSAO;
  const segs=[];let cur=null;
  (words||[]).forEach(w=>{
    if(w.type==='spacing'||w.start==null)return;
    const gap=cur?w.start-cur.end:0;
    const troca=cur&&w.speaker_id&&cur.spk&&w.speaker_id!==cur.spk;
    let quebra;
    if(ver===1){const fimFrase=cur&&/[.?!…]["”']?$/.test(cur.last)&&cur.n>=4;quebra=gap>0.7||troca||cur&&cur.n>=28||fimFrase;}
    else{const fimFrase=cur&&/[.:?!…]["”']?$/.test(cur.last)&&cur.n>=3;
      const longa=cur&&((cur.n>=45&&/[,;]["”']?$/.test(cur.last))||cur.n>=80);
      quebra=gap>1.5||troca||fimFrase||longa;}
    if(!cur||quebra){if(cur)segs.push(cur);cur={start:w.start,end:w.end||w.start,text:'',n:0,spk:w.speaker_id||null,last:'',words:[]};}
    const tx=w.type==='audio_event'?'('+String(w.text).replace(/[()]/g,'')+')':w.text;
    cur.text+=(cur.text?' ':'')+tx;cur.end=w.end!=null?w.end:cur.end;cur.n++;cur.last=String(w.text);
    cur.words.push({t:tx,s:w.start,e:w.end!=null?w.end:w.start});
  });
  if(cur)segs.push(cur);
  segs.forEach((s,i)=>{s.id=i;s.text=s.text.replace(/\s+([,.;:?!…])/g,'$1');});
  return segs;
}
const SCHEMA={type:'object',additionalProperties:false,required:['titulo','blocos','cortes','avisos','sugestoes','comparacao'],properties:{
  comparacao:{type:'array',items:{type:'object',additionalProperties:false,required:['tipo','trecho','roteiro','gravado','explicacao'],properties:{tipo:{type:'string',enum:['faltou','diverge','a_mais']},trecho:{type:'integer'},roteiro:{type:'string'},gravado:{type:'string'},explicacao:{type:'string'}}}},
  titulo:{type:'string'},
  blocos:{type:'array',items:{type:'object',additionalProperties:false,required:['nome','primeiro_trecho'],properties:{nome:{type:'string'},primeiro_trecho:{type:'integer'}}}},
  cortes:{type:'array',items:{type:'object',additionalProperties:false,required:['trecho','motivo'],properties:{trecho:{type:'integer'},motivo:{type:'string',enum:['tomada descartada','começo falso','repetição','fora do conteúdo','vício']}}}},
  avisos:{type:'array',items:{type:'object',additionalProperties:false,required:['trecho','texto'],properties:{trecho:{type:'integer'},texto:{type:'string'}}}},
  sugestoes:{type:'array',items:{type:'object',additionalProperties:false,required:['trecho','tipo','texto','termo_busca_en'],properties:{trecho:{type:'integer'},tipo:{type:'string',enum:['lettering','caixa','broll']},texto:{type:'string'},termo_busca_en:{type:'string'}}}}
}};
const SYS=`Você é o assistente de edição da equipe de vídeos dos Cursos Técnicos (CT). Recebe a transcrição de um vídeo bruto, dividida em trechos numerados com tempo e falante, e faz a decupagem.

O que cortar (lista "cortes"):
- Tomadas repetidas (regra fixa da equipe): quando a mesma frase ou trecho aparece mais de uma vez na transcrição, a versão correta é SEMPRE A ÚLTIMA. Mantenha a última ocorrência e corte todas as anteriores ("tomada descartada" ou "repetição"), mesmo que uma anterior pareça melhor. Só não use a última se ela estiver claramente incompleta (frase abandonada no meio); nesse caso ela é um "começo falso" e vale a anterior. Com o vídeo em partes, "última" segue a ordem das partes e dos trechos numerados.
- Começos falsos e frases abandonadas no meio ("começo falso").
- Falas que não são conteúdo: comentários para a equipe, pedidos para regravar, contagem, "pode cortar", testes de som ("fora do conteúdo").
- Use "vício" só quando o trecho inteiro for hesitação sem conteúdo.
Nunca corte conteúdo técnico que aparece uma única vez. Na dúvida, mantenha.

Avisos (lista "avisos"): use SÓ para sugerir cortar palavras dentro de um trecho que fica (vícios e muletas como "né", "tipo", "éé", "assim", "então" soltos, ou uma palavra repetida). Escreva curto e direto, no formato: Cortar "assim," do início. Não comente qualidade, tom, clareza ou se algo está adequado; se não houver uma palavra para cortar, não registre aviso.

Blocos: divida o conteúdo mantido em 3 a 7 blocos por assunto, na ordem do vídeo, com nomes curtos (2 a 4 palavras) e o número do primeiro trecho de cada bloco. O primeiro bloco começa no primeiro trecho mantido.

Sugestões (com moderação, sempre em trechos mantidos):
- "lettering": termo-chave ou frase curta de até 5 palavras que vale destacar na tela. No máximo um a cada 30 a 40 segundos.
- "caixa": quando a fala enumera itens ou traz uma definição longa. O texto é a lista, com uma linha em branco entre os itens. Escreva símbolos por extenso ("100 para 60", não "100 → 60").
- "broll": imagem de apoio de 3 a 4 segundos para uma fala concreta e visual. "texto" descreve a cena em português e "termo_busca_en" traz 1 a 3 palavras em inglês para buscar num banco de vídeos.
Para lettering e caixa, "termo_busca_en" pode ficar vazio.

Título: um título curto para a vinheta de abertura (até 60 caracteres).

Comparação com o roteiro (lista "comparacao"): só quando a mensagem trouxer o roteiro planejado; sem roteiro, devolva a lista vazia.
Compare o roteiro com o que foi gravado, considerando todas as tomadas (se uma fala do roteiro foi gravada em qualquer tomada, ela não faltou). Registre só o que o editor precisa conferir:
- "faltou": fala ou ideia do roteiro que não aparece em nenhum trecho gravado. "roteiro" traz o texto do roteiro; "gravado" fica vazio; "trecho" é o número do trecho mantido logo antes de onde ela deveria entrar (use -1 se fosse antes do primeiro).
- "diverge": o gravado diz algo diferente do roteiro de um jeito que importa: termo técnico, número, unidade, nome, ordem de passos, ou sentido trocado. Ignore pequenas variações de fala (contrações, sinônimos, ordem de palavras sem mudar o sentido, "né", "então"). "trecho" é o número do trecho (de preferência a tomada que você manteve), "gravado" copia literalmente as palavras desse trecho que divergem (só a parte diferente, de 1 a 15 palavras), "roteiro" traz o texto correspondente do roteiro.
- "a_mais": conteúdo gravado que não está no roteiro e que muda ou acrescenta informação. Não repita aqui o que você já colocou em "cortes". "gravado" copia literalmente as palavras do trecho; "roteiro" fica vazio.
"explicacao" diz em uma frase curta o que é diferente. Siga a ordem do roteiro. Seja criterioso: no máximo 25 itens, os mais importantes.`;
async function claudeDecupar(segs,onP){
  // vídeo em partes: cada parte começa com um cabeçalho, e o tempo de cada trecho é o tempo dentro do arquivo dela
  const multi=fontes.length>1;let pAnt=null;
  const linhas=segs.map(s=>{const f=multi&&s.parte!=null?fontes[s.parte]:null,off=f?f.off:0;
    const cab=multi&&s.parte!==pAnt?'--- Parte '+(s.parte+1)+' ('+f.name+') ---\n':'';pAnt=s.parte;
    return cab+s.id+' ['+fmtDur(s.start-off)+'–'+fmtDur(s.end-off)+']'+(s.spk?' ('+s.spk+')':'')+' '+s.text;}).join('\n');
  const rt=roteiroAtual();
  const user=(multi?'Vídeo gravado em '+fontes.length+' partes (arquivos separados, na ordem abaixo; uma fala pode ter sido regravada em outra parte): '+fontes.map((f,i)=>'Parte '+(i+1)+' = '+f.name+' ('+fmtDur(f.dur)+')').join('; ')+'\n':'')
    +'Vídeo: '+(vid?vid.name:'')+' · duração '+fmtDur(fontes.length?fontes.reduce((a,f)=>a+(f.dur||0),0):(vid?vid.dur:0))+' · idioma '+$('lang2').value+' · pessoas falando: '+nFalantes()+'\n\nTrechos:\n'+linhas
    +(rt?'\n\nRoteiro planejado (compare com a gravação, como pedido em "comparacao"):\n'+rt.slice(0,60000):'\n\nRoteiro: não enviado. Devolva "comparacao" vazia.');
  if(/^sk-or-/.test(keyVals.anthropic))return openrouterDecupar(segs,user,onP);
  const body={model:'claude-opus-5-5',max_tokens:32000,stream:true,system:SYS,output_config:{effort:'medium',format:{type:'json_schema',schema:SCHEMA}},messages:[{role:'user',content:user}],fallbacks:'default'};
  const k=keyVals.anthropic,oauth=/^sk-ant-oat/.test(k);
  const hdr=beta=>{const h={'content-type':'application/json','anthropic-version':'2026-10-21','anthropic-dangerous-direct-browser-access':'true'};
    if(oauth)h['authorization']='Bearer '+k;else h['x-api-key']=k;
    const b=[];if(oauth)b.push('oauth-2025-04-20');if(beta)b.push('server-side-fallback-2026-07-01');if(b.length)h['anthropic-beta']=b.join(',');return h;};
  let r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:hdr(true),body:JSON.stringify(body)});
  if(r.status===400){const t=await r.text();if(/fallback/i.test(t)){delete body.fallbacks;r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:hdr(false),body:JSON.stringify(body)});}else throw new Error('Claude respondeu 400: '+t.slice(0,300));}
  if(r.status===401)throw new Error('A Anthropic recusou a chave (401). Use uma chave de API do Console (começa com sk-ant-api03-), ativa e com créditos. Corrija o campo e clique em Tentar de novo: a transcrição não é refeita.');
  if(!r.ok)throw new Error('Claude respondeu '+r.status+': '+(await r.text()).slice(0,300));
  const reader=r.body.getReader(),dec=new TextDecoder();let buf='',txt='',stop=null;const esperado=Math.max(1500,segs.length*30);
  while(true){
    const {done,value}=await reader.read();if(done)break;
    buf+=dec.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n\n'))>=0){
      const chunk=buf.slice(0,i);buf=buf.slice(i+2);
      const line=chunk.split('\n').find(l=>l.startsWith('data:'));if(!line)continue;
      let ev;try{ev=JSON.parse(line.slice(5));}catch(e){continue;}
      if(ev.type==='content_block_start'&&ev.content_block&&ev.content_block.type==='fallback')txt='';
      else if(ev.type==='content_block_delta'&&ev.delta&&ev.delta.type==='text_delta'){txt+=ev.delta.text;onP(Math.min(95,txt.length/esperado*100));}
      else if(ev.type==='message_delta'&&ev.delta&&ev.delta.stop_reason)stop=ev.delta.stop_reason;
      else if(ev.type==='error')throw new Error('Claude: '+((ev.error&&ev.error.message)||'erro no streaming'));
    }
  }
  if(stop==='refusal')throw new Error('O Claude recusou o pedido.');
  if(stop==='max_tokens')throw new Error('A resposta do Claude ficou longa demais.');
  try{return JSON.parse(txt);}catch(e){throw new Error('A resposta do Claude não veio em JSON válido.');}
}
// chamada curta (sem streaming) que devolve JSON: usada para transformar as palavras selecionadas num termo de busca em inglês
async function claudeJSON(system,user,schema,maxTokens){
  const k=keyVals.anthropic;if(!k)throw new Error('sem chave da Anthropic');
  if(/^sk-or-/.test(k)){
    const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+k,'X-Title':'Assistente Edicao CT'},
      body:JSON.stringify({model:'anthropic/claude-opus-5.5',max_tokens:maxTokens,reasoning_effort:'low',messages:[{role:'system',content:system+'\n\nResponda só com o JSON pedido.'},{role:'user',content:user}],
        response_format:{type:'json_schema',json_schema:{name:'resposta',strict:true,schema}}})});
    if(!r.ok)throw new Error('OpenRouter respondeu '+r.status);
    const j=await r.json();return lerJson(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content);
  }
  const oauth=/^sk-ant-oat/.test(k);
  const body={model:'claude-opus-5-5',max_tokens:maxTokens,system,output_config:{effort:'low',format:{type:'json_schema',schema}},messages:[{role:'user',content:user}],fallbacks:'default'};
  const hdr=beta=>{const h={'content-type':'application/json','anthropic-version':'2026-10-21','anthropic-dangerous-direct-browser-access':'true'};
    if(oauth)h['authorization']='Bearer '+k;else h['x-api-key']=k;
    const b=[];if(oauth)b.push('oauth-2025-04-20');if(beta)b.push('server-side-fallback-2026-07-01');if(b.length)h['anthropic-beta']=b.join(',');return h;};
  let r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:hdr(true),body:JSON.stringify(body)});
  if(r.status===400){const t=await r.text();if(/fallback/i.test(t)){delete body.fallbacks;r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:hdr(false),body:JSON.stringify(body)});}else throw new Error('Claude respondeu 400: '+t.slice(0,200));}
  if(!r.ok)throw new Error('Claude respondeu '+r.status);
  const j=await r.json();
  if(j.stop_reason==='refusal')throw new Error('O Claude recusou o pedido.');
  const tb=(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');
  return lerJson(tb);
}
const BUSCA_SCHEMA={type:'object',additionalProperties:false,required:['termo_en','alternativas','cena_pt'],properties:{termo_en:{type:'string'},alternativas:{type:'array',items:{type:'string'}},cena_pt:{type:'string'}}};
const BUSCA_SYS=`Você ajuda um editor de vídeos educativos (Cursos Técnicos do SENAI) a achar um vídeo curto de apoio (B-roll de 3 a 4 segundos) num banco de vídeos gratuito (Pixabay), que busca por palavras em inglês e funciona melhor com termos visuais simples.
Recebe a fala do apresentador, as palavras que o editor selecionou e o contexto do vídeo. Pense em qual cena filmável ilustra melhor a ideia selecionada, dentro do contexto da fala.
- "termo_en": 2 a 3 substantivos em inglês, concretos e visuais (objetos, lugares, pessoas), do jeito que aparecem nas tags de um banco de vídeos. Evite verbos e palavras genéricas soltas ("running", "working", "people", "concept"), sem artigos, sem pontuação. Ex.: "factory assembly line", "warehouse shelves", "conveyor belt factory".
- "alternativas": 2 ou 3 buscas em inglês cada vez mais amplas, para usar se a primeira não trouxer resultado; a última com 1 ou 2 palavras.
- "cena_pt": uma frase curta em português descrevendo a cena procurada.`;
const buscaCache=new Map();
async function termoComIA(it){
  const sel=selTexto(it);
  let bloco='';for(const x of items){if(x===it)break;if(x.type==='band')bloco=x.name;}
  const fala=textoMantido(it);
  const chave=sel+'|'+fala;if(buscaCache.has(chave))return buscaCache.get(chave);
  const user='Vídeo: '+(vinTitle||(vid&&vid.name)||'')+'\nBloco: '+bloco+'\nFala completa: '+fala+'\nPalavras selecionadas pelo editor: '+sel;
  const r=await claudeJSON(BUSCA_SYS,user,BUSCA_SCHEMA,2000);
  const out={q:String(r.termo_en||'').trim(),alts:(r.alternativas||[]).map(s=>String(s).trim()).filter(Boolean).slice(0,3),cena:String(r.cena_pt||'').trim()};
  if(!out.q)throw new Error('a IA não devolveu o termo');
  buscaCache.set(chave,out);return out;
}
function lerJson(txt){
  let t=String(txt||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'');
  try{return JSON.parse(t);}catch(e){}
  const a=t.indexOf('{'),b=t.lastIndexOf('}');
  if(a>=0&&b>a){try{return JSON.parse(t.slice(a,b+1));}catch(e){}}
  throw new Error('A resposta do Claude não veio em JSON válido.');
}
async function openrouterDecupar(segs,user,onP){
  const body={model:'anthropic/claude-opus-5.5',max_tokens:32000,stream:true,reasoning_effort:'medium',
    messages:[{role:'system',content:SYS+'\n\nResponda só com o JSON pedido, sem texto antes ou depois.'},{role:'user',content:user}],
    response_format:{type:'json_schema',json_schema:{name:'decupagem',strict:true,schema:SCHEMA}}};
  const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',
    headers:{'content-type':'application/json','authorization':'Bearer '+keyVals.anthropic,'X-Title':'Assistente Edicao CT'},body:JSON.stringify(body)});
  if(r.status===401)throw new Error('O OpenRouter recusou a chave (401). Confira a chave (começa com sk-or-) e clique em Tentar de novo: a transcrição não é refeita.');
  if(r.status===402)throw new Error('O OpenRouter avisou que faltam créditos na conta (402).');
  if(!r.ok)throw new Error('OpenRouter respondeu '+r.status+': '+(await r.text()).slice(0,300));
  const reader=r.body.getReader(),dec=new TextDecoder();let buf='',txt='',fim=null;const esperado=Math.max(1500,segs.length*30);
  while(true){
    const {done,value}=await reader.read();if(done)break;
    buf+=dec.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n'))>=0){
      const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
      if(!line.startsWith('data:'))continue;
      const data=line.slice(5).trim();if(data==='[DONE]')continue;
      let ev;try{ev=JSON.parse(data);}catch(e){continue;}
      if(ev.error)throw new Error('OpenRouter: '+(ev.error.message||JSON.stringify(ev.error)).slice(0,300));
      const ch=ev.choices&&ev.choices[0];if(!ch)continue;
      if(ch.delta&&typeof ch.delta.content==='string'&&ch.delta.content){txt+=ch.delta.content;onP(Math.min(95,txt.length/esperado*100));}
      if(ch.finish_reason)fim=ch.finish_reason;
    }
  }
  if(fim==='length')throw new Error('A resposta do Claude ficou longa demais.');
  if(fim==='content_filter')throw new Error('O pedido foi recusado pelo filtro de conteúdo.');
  return lerJson(txt);
}
function montar(segs,res){
  res=res||{titulo:'',blocos:[],cortes:[],avisos:[],sugestoes:[]};
  const corte=new Map(res.cortes.map(c=>[c.trecho,c.motivo]));
  // avisos: só os que sugerem cortar algo (os comentários sobre "fica melhor ou pior" não aparecem, nem os de decupagens antigas)
  const aviso=new Map(res.avisos.filter(a=>/^\W*cort(ar|e)\b/i.test(a.texto)).map(a=>[a.trecho,a.texto]));
  const sug=new Map();res.sugestoes.forEach(s=>{if(!sug.has(s.trecho))sug.set(s.trecho,s);});
  // switch "Sugerir separação em blocos" (tela de upload): desligado, ignora os blocos da IA e fica um bloco só
  const bloco=new Map(($('blocosAuto').checked?res.blocos:[]).map(b=>[b.primeiro_trecho,b.nome]));
  const out=[];let temBloco=false;let prevEnd=0,prevParte=null;
  segs.forEach((s,idx)=>{
    const parte=s.parte==null?null:s.parte;
    // nova parte (outro arquivo): a pausa conta a partir do começo dela, nunca atravessa de um arquivo para o outro
    if(parte!==prevParte){prevEnd=parte!=null&&fontes[parte]?fontes[parte].off:prevEnd;prevParte=parte;}
    const gap=s.start-prevEnd;
    if(gap>1.5){const d=gap;out.push(R('[ pausa '+d.toFixed(1).replace('.',',')+' s ]',d,{start:prevEnd,end:s.start,cut:true,tag:['silêncio','danger'],silencio:true,parte}));}
    if(bloco.has(s.id)){out.push(B(bloco.get(s.id),null));temBloco=true;}
    const o={sid:s.id,parte,start:s.start,end:s.end,spk:s.spk,kw:'industry',words:(s.words||[]).map(w=>({t:w.t,s:w.s,e:w.e,cut:false}))};
    if(corte.has(s.id)){o.cut=true;o.tag=[corte.get(s.id),'danger'];}
    else if(aviso.has(s.id))o.tag=[aviso.get(s.id),'warning'];
    const g=sug.get(s.id);
    if(g&&!o.cut){
      if(g.tipo==='broll'){o.sug=g.texto;o.kw=g.termo_busca_en||'industry';}
      else{o.sug=(g.tipo==='caixa'?'caixa lateral: ':'lettering: ')+g.texto.split('\n')[0].slice(0,60);o.sl=g.tipo==='caixa'?1:0;
        o.ltDef=g.tipo==='caixa'?[g.texto.split('\n').filter(Boolean)[0].slice(0,40),g.texto]:[g.texto,g.texto];if(g.termo_busca_en)o.kw=g.termo_busca_en;}
    }
    out.push(R(s.text,Math.max(0.1,s.end-s.start),o));
    prevEnd=s.end;
  });
  if(!temBloco||out[0].type!=='band')out.unshift(B('Início',null));
  if(res.titulo)vinTitle=res.titulo;
  comparacao=Array.isArray(res.comparacao)&&res._roteiro?res.comparacao:null;roteiroUsado=res._roteiro||'';
  items.splice(0,items.length,...out);
  render();
}
// ---- roteiro (opcional) e etapa Validação ----
let comparacao=null,roteiroUsado='',lastSegs=null,decBase='';
function roteiroAtual(){return (($('roteiro')&&$('roteiro').value)||'').trim();}
function hashTxt(s){let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return (h>>>0).toString(36)+'-'+s.length;}
// a versão das instruções da IA entra na chave: quando as instruções mudam, a decupagem é refeita (a transcrição não)
const DEC_VERSAO='v4';   // v4 (05/12): trechos por frase (SEG_VERSAO 2); decupagens guardadas com os trechos antigos não servem
function decKeyDe(rt){return 'ct-dec:'+DEC_VERSAO+':'+decBase+(rt?':r'+hashTxt(rt):'');}
// .docx = zip; lê word/document.xml direto no navegador (DecompressionStream), sem biblioteca
async function lerDocx(file){
  const buf=new Uint8Array(await file.arrayBuffer()),dv=new DataView(buf.buffer);
  let e=buf.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error('o arquivo não parece um .docx');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const td=new TextDecoder();
  for(let i=0;i<n;i++){
    if(dv.getUint32(p,true)!==0x02014b50)break;
    const met=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lho=dv.getUint32(p+42,true);
    const nome=td.decode(buf.subarray(p+46,p+46+nl)).replace(/\\/g,'/');
    if(nome==='word/document.xml'){
      const ini=lho+30+dv.getUint16(lho+26,true)+dv.getUint16(lho+28,true),dados=buf.slice(ini,ini+cs);
      const xml=met===0?dados:new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      const d=new DOMParser().parseFromString(td.decode(xml),'application/xml'),W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
      return [...d.getElementsByTagNameNS(W,'p')].map(pp=>[...pp.getElementsByTagNameNS(W,'t')].map(t=>t.textContent).join('')).join('\n').replace(/\n{3,}/g,'\n\n').trim();
    }
    p+=46+nl+xl+cl;
  }
  throw new Error('não achei o texto dentro do .docx');
}
function normTok(s){return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');}
// acha, nas palavras da fala, o trecho "gravado" que a IA apontou (exato; se não, a janela mais parecida)
function acharTrecho(it,txt){
  const alvo=String(txt||'').split(/\s+/).map(normTok).filter(Boolean);
  if(!alvo.length||!it.words||!it.words.length)return null;
  const ws=it.words.map(w=>normTok(w.t)),L=alvo.length;
  for(let i=0;i+L<=ws.length;i++){let ok=true;for(let j=0;j<L;j++)if(ws[i+j]!==alvo[j]){ok=false;break;}if(ok)return [...Array(L).keys()].map(j=>i+j);}
  let best=null,bs=0;const setA=new Set(alvo);
  for(let i=0;i<ws.length;i++){const win=ws.slice(i,i+L);const m=win.filter(x=>setA.has(x)).length;if(m>bs){bs=m;best=[...Array(win.length).keys()].map(j=>i+j);}}
  return bs/L>=0.6?best:null;
}
// pendências = o que a IA apontou e o usuário ainda não resolveu nos cortes (fala cortada ou palavras divergentes cortadas some)
function avaliarComparacao(){
  return (comparacao||[]).map(c=>{
    const row=items.find(r=>r.type==='row'&&r.sid===c.trecho)||null;
    if(c.tipo==='faltou')return {c,row,st:'pendente'};
    if(!row)return {c,row,st:'pendente'};
    if(row.cut)return {c,row,st:'resolvida'};
    const idx=acharTrecho(row,c.gravado);
    if(idx&&idx.every(i=>row.words[i].cut))return {c,row,st:'resolvida'};
    return {c,row,st:'pendente',idx};
  });
}
function limparValidacao(){rot.querySelectorAll('.cmpbox,.cmpmiss').forEach(x=>x.remove());document.querySelectorAll('.valtop').forEach(x=>x.remove());rot.querySelectorAll('.w.wdiv').forEach(x=>x.classList.remove('wdiv'));}
let valEditando=false;
function pintaValidacao(){
  limparValidacao();
  const lista=avaliarComparacao(),pend=lista.filter(x=>x.st==='pendente'),res=lista.length-pend.length;
  const nF=pend.filter(x=>x.c.tipo==='faltou').length,nD=pend.filter(x=>x.c.tipo==='diverge').length,nA=pend.filter(x=>x.c.tipo==='a_mais').length;
  $('valsum').innerHTML='<div class="lab">Validação com o roteiro</div>'+(comparacao?'<div class="csg"><span><b>'+nF+'</b>faltaram</span><span><b>'+nD+'</b>diferentes</span><span><b>'+nA+'</b>a mais</span></div><div class="vnote">'+(res?res+' apontamento'+(res>1?'s':'')+' já resolvido'+(res>1?'s':'')+' nos cortes · ':'')+'Volte aos Cortes para ajustar; a lista se atualiza sozinha.</div>':'<div class="vnote">Sem roteiro comparado. Cole o roteiro ao lado para a IA comparar, ou siga para os inserts.</div>');
  if(modo!=='val')return;
  // estado da comparação ou campo para colar o roteiro: no cartão embaixo da linha do tempo (05/12, pedido do usuário;
  // antes ficava no topo do roteiro)
  const top=document.createElement('div');top.className='valtop';
  const mostrarEditor=!comparacao||valEditando;
  top.innerHTML=(comparacao&&!valEditando?'<span class="ok">✓ Comparado com o roteiro</span> · '+(pend.length?pend.length+' ponto'+(pend.length>1?'s':'')+' para conferir':'nada pendente: o que ficou no vídeo bate com o roteiro')+(res?' · '+res+' já resolvido'+(res>1?'s':'')+' nos cortes':'')+' <button type="button" class="lnk" data-a="trocar">Trocar roteiro</button>'
      :'<b>'+(comparacao?'Trocar o roteiro':'Sem roteiro para comparar')+'</b><div class="vtst">Cole o roteiro e a IA compara com a gravação: falas puladas, trechos diferentes e o que foi dito a mais.</div><textarea spellcheck="false" placeholder="Cole aqui o texto do roteiro"></textarea><div class="vtact"><button type="button" class="btnp" data-a="comparar">Comparar com a IA</button><button type="button" data-a="arquivo">Enviar arquivo</button>'+(comparacao?'<button type="button" data-a="cancelar">Cancelar</button>':'')+'<span class="vtst" data-st></span></div>');
  const vcard=document.querySelector('.valcard');if(vcard)vcard.prepend(top);else rot.prepend(top);
  if(mostrarEditor){const ta=top.querySelector('textarea');ta.value=roteiroAtual();ta.oninput=()=>{$('roteiro').value=ta.value;};
    // arrastar o arquivo do roteiro (.txt, .md, .docx) para a caixa
    let n=0;top.classList.add('soltavel');
    top.addEventListener('dragenter',e=>{e.preventDefault();n++;top.classList.add('over');});
    top.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';});
    top.addEventListener('dragleave',()=>{if(--n<=0){n=0;top.classList.remove('over');}});
    top.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();n=0;top.classList.remove('over');const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)carregarRoteiro(f);});}
  top.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(a==='trocar'){valEditando=true;pintaValidacao();}
    else if(a==='cancelar'){valEditando=false;pintaValidacao();}
    else if(a==='arquivo')$('rotFile').click();
    else if(a==='comparar')compararAgora(top.querySelector('[data-st]'));};
  // apontamentos: na fala (diferente / a mais) ou entre as falas (faltou)
  const depois=new Map();
  pend.forEach(({c,row,idx})=>{
    if(c.tipo!=='faltou'&&row&&row.el){
      if(idx)idx.forEach(i=>{if(!row.words[i].cut){const s=row.el.querySelector('.w[data-i="'+i+'"]');if(s)s.classList.add('wdiv');}});
      const bx=document.createElement('div');bx.className='cmpbox';
      bx.innerHTML=c.tipo==='diverge'?'<b>Diferente do roteiro</b>Roteiro: <q>'+esc(c.roteiro)+'</q><small>'+esc(c.explicacao)+'</small>':'<b>Não está no roteiro</b><q>'+esc(c.gravado)+'</q><small>'+esc(c.explicacao)+'</small>';
      const rp=row.el.querySelector('.resp');row.el.querySelector('.ac').insertBefore(bx,rp||null);return;
    }
    const mk=document.createElement('div');mk.className='cmpmiss';
    mk.innerHTML='<b>'+(c.tipo==='faltou'?'Faltou gravar':c.tipo==='diverge'?'Diferente do roteiro':'Não está no roteiro')+'</b>'+esc(c.roteiro||c.gravado)+'<small>'+esc(c.explicacao)+'</small>';
    if(!(row&&row.el)){rot.prepend(mk);return;}
    const ref=depois.get(row)||row.el;
    ref.after(mk);depois.set(row,mk);
  });
}
async function compararAgora(stEl){
  const st=t=>{if(stEl)stEl.textContent=t;};
  const rt=roteiroAtual();
  if(!rt){st('Cole o roteiro primeiro.');return;}
  if(!lastSegs){st('Para comparar é preciso um vídeo transcrito (o exemplo não tem transcrição).');return;}
  if(!keyVals.anthropic){st('Falta a chave da Anthropic ou do OpenRouter (tela de upload).');return;}
  // barra de progresso no topo da caixa: é outra chamada à IA e demora
  const top=stEl&&stEl.closest('.valtop');let bar=null,fill=null,tv=null,pct=0;
  if(top){top.querySelector('.vbar')?.remove();bar=document.createElement('div');bar.className='vbar';
    bar.innerHTML='<div class="vbarl"><span>Comparando o roteiro com a gravação…</span><b>0%</b></div><div class="vbart"><i></i></div>';
    top.prepend(bar);fill=bar.querySelector('i');top.querySelectorAll('button,textarea').forEach(x=>x.disabled=true);}
  const mostra=p=>{pct=Math.max(pct,Math.min(99,p));if(fill){fill.style.width=pct+'%';bar.querySelector('b').textContent=Math.round(pct)+'%';}};
  // enquanto a IA ainda não manda nada, a barra anda devagar sozinha até 15% para mostrar que está trabalhando
  tv=setInterval(()=>{if(pct<15)mostra(pct+0.5);},400);
  st('');
  try{
    const r=await claudeDecupar(lastSegs,p=>mostra(15+p*0.85));
    clearInterval(tv);mostra(100);if(fill){fill.style.width='100%';bar.querySelector('b').textContent='100%';}
    r._roteiro=rt;
    comparacao=Array.isArray(r.comparacao)?r.comparacao:[];roteiroUsado=rt;valEditando=false;pintaValidacao();
  }catch(e){clearInterval(tv);if(bar)bar.remove();if(top)top.querySelectorAll('button,textarea').forEach(x=>x.disabled=false);st('Não deu para comparar: '+(e.message||e));}
}
// sem reaproveitamento (02/12): apaga as transcrições e decupagens que versões antigas guardavam no navegador
try{Object.keys(localStorage).filter(k=>/^ct-(tr|dec):/.test(k)).forEach(k=>localStorage.removeItem(k));}catch(e){}
try{if(localStorage.getItem('ct-blocos')==='0')$('blocosAuto').checked=false;}catch(e){}
$('blocosAuto').addEventListener('change',()=>{try{localStorage.setItem('ct-blocos',$('blocosAuto').checked?'1':'0');}catch(e){}});
// seletor do motor da transcrição: trocar depois de transcrito descarta a transcrição atual e libera "Transcrever de novo"
function pintaMotor(){const m=motorAtual();$('motorTr').querySelectorAll('button').forEach(b=>{const on=b.dataset.v===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});}
pintaMotor();
$('motorTr').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const m=b.dataset.v;if(m===motorAtual())return;
  try{localStorage.setItem('ct-motor',m);}catch(e){}pintaMotor();
  if(fontes.some(f=>f.tr)){fontes.forEach(f=>{f.tr=null;});
    const en=$('enviar');en.hidden=false;en.disabled=false;en.textContent='Transcrever de novo com o '+MOTORES[m];
    $('motorInfo').textContent='A transcrição atual foi feita com o outro motor. Clique em "Transcrever de novo" para usar o '+MOTORES[m]+'.';}
  else $('motorInfo').textContent='ElevenLabs. Se a transcrição vier com erros, troque o motor e transcreva de novo.';});
$('rotArq').onclick=()=>$('rotFile').click();
$('rotFile').onchange=()=>{const f=$('rotFile').files[0];$('rotFile').value='';if(f)carregarRoteiro(f);};
// a caixa do roteiro também aceita arrastar o arquivo
{const ri=$('rotin');let n=0;
  ri.addEventListener('dragenter',e=>{e.preventDefault();n++;ri.classList.add('over');});
  ri.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();});
  ri.addEventListener('dragleave',()=>{if(--n<=0){n=0;ri.classList.remove('over');}});
  ri.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();n=0;ri.classList.remove('over');const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)carregarRoteiro(f);});}
async function carregarRoteiro(f){
  try{const t=/\.docx$/i.test(f.name)?await lerDocx(f):(await f.text()).replace(/^﻿/,'');
    $('roteiro').value=t.trim();$('rotInfo').textContent=f.name+' · '+t.trim().length+' caracteres';
    if(modo==='val'&&!$('view-ed').hidden){valEditando=true;pintaValidacao();}
  }catch(e){$('rotInfo').textContent='Não deu para ler: '+(e.message||e);}
};
$('roteiro').addEventListener('input',()=>{const n=roteiroAtual().length;$('rotInfo').textContent=n?n+' caracteres':'.txt, .md ou .docx';});
async function startUpload(files,retomar){
  const tk=++upToken;ready=false;moVisto=false;lastFiles=files;paintSteps('up');setProg(0);
  $('drop').hidden=true;$('upfile').hidden=false;$('goed').disabled=true;$('retry').hidden=true;
  const st=['run','','',''],pc=[10,0,0,0],ms=[];
  const draw=()=>procRender(st,pc,ms);draw();
  const falha=(i,e)=>{st[i]='err';ms[i]=String(e&&e.message||e);draw();$('retry').hidden=false;};
  // 1) lê cada arquivo (miniatura, duração, resolução); a ordem das partes segue o nome do arquivo e pode ser trocada
  if(!retomar){
    fontes=files.map(f=>({file:f,name:f.name,size:f.size,off:0}));vid=fontes[0];PV=null;pintaFontes();
    for(let i=0;i<fontes.length;i++){const f=fontes[i];const r=await probe(f.file);if(tk!==upToken)return;Object.assign(f,r);pc[0]=(i+1)/fontes.length*100;draw();pintaFontes();}
  }
  const N=fontes.length,deN=i=>N>1?' ('+(i+1)+' de '+N+')':'';
  recalcOffsets(fontes.map((f,i)=>i));
  st[0]='ok';pc[0]=100;ms[0]=N>1?N+' vídeos':'pronto';draw();
  // o vídeo fica preparado aqui; áudio, transcrição e IA só começam quando a pessoa clica em Enviar (dá tempo de colar o roteiro)
  // Enviar (ativo) e, embaixo, Ir para os cortes (cinza até o processamento terminar)
  if(!retomar){$('enviar').hidden=false;$('enviar').disabled=false;$('enviar').textContent='Enviar';$('goed').hidden=false;$('goed').disabled=true;pintaFontes();$('upnote').textContent=(N>1?'Vídeos prontos. Confira a ordem das partes. ':'Vídeo pronto. ')+'Se tiver o roteiro, cole ou envie o arquivo abaixo. Depois clique em Enviar para extrair o áudio, transcrever e decupar com a IA.';return;}
  $('enviar').hidden=false;$('enviar').disabled=true;$('enviar').textContent='Enviado';$('goed').hidden=false;pintaFontes();$('upnote').textContent='Insira as chaves da ElevenLabs e da Anthropic antes de enviar o vídeo. Sem as chaves, os cortes abrem com o roteiro de exemplo.';
  // 2) áudio de cada parte
  st[1]='run';pc[1]=0;draw();const t0=performance.now();
  for(let i=0;i<N;i++){const f=fontes[i];if(f.audio)continue;
    try{const res=await extrairAudio(f.file,p=>{if(tk===upToken){pc[1]=(i+p)/N*100;ms[1]='parte'+deN(i);draw();}});if(tk!==upToken)return;
      f.audio=res.buf;if(!(f.dur>0))f.dur=res.info.dur;if(!f.w){f.w=res.info.w;f.h=res.info.h;}f.fps=res.info.fps;pintaFontes();}
    catch(e){falha(1,new Error((N>1?f.name+': ':'')+(e.message||e)));return;}
  }
  recalcOffsets(fontes.map((f,i)=>i));
  ms[1]=fmtSize(fontes.reduce((a,f)=>a+f.audio.byteLength,0))+' em '+Math.round((performance.now()-t0)/1000)+' s';st[1]='ok';pc[1]=100;draw();
  fontes.forEach(f=>{if(!f.ok&&!f.proxying&&!f.proxy)iniciarProxy(f,tk);});
  // 3) transcrição de cada parte (cada uma com o seu cache)
  let segs=null;
  if(!keyVals.elevenlabs){st[2]='ok';pc[2]=100;ms[2]='sem chave: roteiro de exemplo';st[3]='ok';pc[3]=100;ms[3]='sem chave: roteiro de exemplo';draw();
    ready=true;$('goed').disabled=false;paintSteps('up');setProg(1);return;}
  // SEM reaproveitamento entre envios (decisão do usuário, 02/12): todo arquivo enviado é transcrito e decupado do zero,
  // como se fosse a primeira vez. Motivo: o cache por nome + tamanho deu a transcrição do video_06 do PPP_GR2 para o
  // video_06 do PP_GR4 (mesmo nome e mesmo tamanho). Só dentro do mesmo envio a transcrição fica em memória (f.tr), para
  // "Tentar de novo" depois de uma falha na IA não pagar a transcrição outra vez.
  st[2]='run';pc[2]=3;draw();
  for(let i=0;i<N;i++){const f=fontes[i];
    // impressão digital do conteúdo: o servidor usa para achar o arquivo certo no PC ao exportar
    if(!f.assin){try{f.assin=await assinaturaArquivo(f.file);}catch(e){f.assin='';}}
    f.trKey='tr:'+f.name+':'+f.size+':'+(f.assin||'x');
    if(!f.tr){
      const base=i/N*100,tick=setInterval(()=>{const alvo=base+90/N;if(pc[2]<alvo){pc[2]+=Math.max(.2,(alvo-pc[2])/40);ms[2]='parte'+deN(i);draw();}},500);
      try{f.tr=await transcrever(f.audio);}catch(e){clearInterval(tick);falha(2,new Error((N>1?f.name+': ':'')+(e.message||e)));return;}
      clearInterval(tick);if(tk!==upToken)return;
    }
  }
  // trechos de todas as partes numa linha só (tempo T), numerados em sequência
  segs=[];fontes.forEach((f,i)=>segmentar(f.tr.words).forEach(s=>{s.start+=f.off;s.end+=f.off;s.words.forEach(w=>{w.s+=f.off;w.e+=f.off;});s.parte=i;segs.push(s);}));
  segs.forEach((s,i)=>{s.id=i;});
  lastSegs=segs;decBase=N===1?fontes[0].trKey:'multi:'+hashTxt(fontes.map(f=>f.trKey).join('|'));
  const nPal=fontes.reduce((a,f)=>a+(f.tr.words||[]).filter(w=>w.type==='word').length,0);
  ms[2]=segs.length+' trechos · '+nPal+' palavras · '+MOTORES[motorAtual()];st[2]='ok';pc[2]=100;draw();
  if(!segs.length){falha(2,new Error('A transcrição veio vazia.'));return;}
  // 4) decupagem
  if(!keyVals.anthropic){montar(segs,null);st[3]='ok';pc[3]=100;ms[3]='sem chave: só a transcrição, sem cortes da IA';draw();}
  else{
    st[3]='run';pc[3]=2;draw();
    // a decupagem também é sempre feita na hora (sem cache entre envios)
    const rt=roteiroAtual();
    try{const res=await claudeDecupar(segs,p=>{if(tk===upToken){pc[3]=p;draw();}});if(tk!==upToken)return;
      res._roteiro=rt;
      montar(segs,res);ms[3]=res.cortes.length+' cortes · '+res.blocos.length+' blocos · '+res.sugestoes.length+' sugestões'+(rt&&Array.isArray(res.comparacao)?' · '+res.comparacao.length+' pontos do roteiro':'');}
    catch(e){falha(3,e);$('semia').hidden=false;$('semia').onclick=()=>{montar(segs,null);$('semia').hidden=true;$('retry').hidden=true;st[3]='ok';pc[3]=100;ms[3]='sem IA: só a transcrição';draw();ready=true;$('goed').disabled=false;paintSteps('up');setProg(1);};return;}
    st[3]='ok';pc[3]=100;draw();
  }
  ready=true;$('goed').disabled=false;paintSteps('up');setProg(1);
}
// ---- prévia editada: toca só os trechos mantidos, recalculados a cada corte ----
let ranges=[],edDur=0,rowMode=null,skDrag=false,skPos=0,lastPlaying=null,lastWordEl=null,lastAgX=-1;
const ALTURA_FALA=0.15;
function seguirRoteiro(el){
  if(!el||el.offsetParent===null)return;
  if(rot.scrollHeight<=rot.clientHeight+2){const e=el.getBoundingClientRect();if(e.top<0||e.bottom>innerHeight)el.scrollIntoView({block:'center'});return;}
  const r=rot.getBoundingClientRect(),e=el.getBoundingClientRect();
  // 03/12 (pedido do usuário): em todas as etapas e layouts, a fala que está tocando fica sempre na MESMA altura da lista
  // (topo da fala a ~15% da altura, deixando a fala anterior à vista), para ler o texto enquanto assiste
  rolarSuave(rot,Math.max(0,Math.min(rot.scrollHeight-rot.clientHeight,rot.scrollTop+(e.top-r.top)-r.height*ALTURA_FALA)));
}
let rolagemTimer=null;
function rolarSuave(box,alvo){
  alvo=Math.max(0,Math.min(alvo,box.scrollHeight-box.clientHeight));
  clearInterval(rolagemTimer);const ini=box.scrollTop,d=alvo-ini,t0=Date.now(),dur=260;
  if(Math.abs(d)<2){box.scrollTop=alvo;return;}
  rolagemTimer=setInterval(()=>{const k=Math.min(1,(Date.now()-t0)/dur),ez=1-Math.pow(1-k,3);box.scrollTop=ini+d*ez;if(k>=1)clearInterval(rolagemTimer);},15);
}
function fmtT(s){s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
// trechos mantidos de uma fala, considerando as palavras cortadas (hs/he = borda vizinha de uma palavra cortada)
// padrão CT: toda fala já começa com este respiro (em quadros) antes da primeira palavra mantida, para o corte não ficar seco.
// O "Respiro antes" que aparece na fala soma a partir daqui (0 = só o padrão).
const RESPIRO_BASE_INI_F=3;
function keptGroups(it){
  if(it.cut||it.start==null)return [];
  if(!it.words||!it.words.length){const fr=1/((vid&&vid.fps)||29.97);
    const L=limitesParte(it);return [{s:Math.max(L[0],it.start-(RESPIRO_BASE_INI_F+(it.padIniF||0))*fr),e:Math.min(L[1],it.end+(it.padFimF||0)*fr),hs:!!it.padIniF,he:!!it.padFimF}];}
  const g=[];let cur=null;
  it.words.forEach((w,i)=>{
    if(w.cut){if(cur){cur.he=true;g.push(cur);cur=null;}return;}
    if(!cur)cur={s:w.s,e:w.e,hs:i>0&&it.words[i-1].cut,he:false};else cur.e=w.e;
  });
  if(cur)g.push(cur);
  if(g.length){const fr=1/((vid&&vid.fps)||29.97);
    const L=limitesParte(it);g[0].s=Math.max(L[0],g[0].s-(RESPIRO_BASE_INI_F+(it.padIniF||0))*fr);g[g.length-1].e=Math.min(L[1],g[g.length-1].e+(it.padFimF||0)*fr);
    if(it.padIniF)g[0].hs=true;if(it.padFimF)g[g.length-1].he=true;}
  return g;
}
function rowKeepDur(it){return keptGroups(it).reduce((a,g)=>a+(g.e-g.s),0);}
function calcRanges(){
  const rows=items.filter(i=>i.type==='row'&&i.start!=null).sort((a,b)=>a.start-b.start);
  const out=[];
  rows.forEach(it=>keptGroups(it).forEach((g,gi)=>{
    let s=Math.max(0,g.hs?g.s-0.02:g.s-0.05);const e=g.he?g.e+0.04:g.e+0.12;
    const l=out[out.length-1];
    // quebra manual de bloco: começa um trecho novo (ponto de corte no XML), mesmo sem tempo removido
    const quebra=gi===0&&it.quebra;
    if(l&&s-l.e<0.35&&!l.he&&!g.hs&&!quebra)l.e=Math.max(l.e,e);
    else{if(l&&s<l.e)s=l.e;out.push({s,e,he:g.he});}
    if(out.length)out[out.length-1].he=g.he;
  }));
  let acc=0;out.forEach(r=>{r.acc=acc;acc+=r.e-r.s;});
  ranges=out;edDur=acc;
  preposicionarPartes();
}
function emRange(t){return ranges.find(r=>t>=r.s-0.03&&t<r.e);}
function src2ed(t){for(const r of ranges){if(t<r.s)return r.acc;if(t<=r.e)return r.acc+(t-r.s);}return edDur;}
function ed2src(x){for(const r of ranges){if(x<=r.acc+(r.e-r.s))return r.s+(x-r.acc);}return ranges.length?ranges[ranges.length-1].e:0;}
function playerTick(){playerStep();requestAnimationFrame(playerTick);}
setInterval(playerStep,100);
function playerStep(){
  const v=videoPrincipal();
  if(v&&v.tocando&&v.paused&&!rowMode){
    // o arquivo parou sem a pessoa pausar (acabou a parte, ou a próxima parte ainda não começou): segue a sequência
    const now=performance.now();
    if(!v._retry||now-v._retry>400){v._retry=now;const T=v.currentTime;const acabou=v.el.ended||T>=(fontes[v.a].off+(fontes[v.a].dur||0))-0.05;
      const dentro=!acabou&&!!emRange(T);let alvo=null;
      if(!dentro){const n=ranges.find(r=>r.s>T+0.05);if(n)alvo=n.s;}
      if(alvo!=null){v.currentTime=alvo;v.el.play().catch(()=>{});}
      else if(dentro)v.el.play().catch(()=>{});
      else v.tocando=false;}
  }
  if(v&&v.readyState>=1){
    const t=v.currentTime;
    if(!v.paused)vigiaQuadros(v.el,t);else v.el._vq=null;
    if(!v.paused){
      if(rowMode){if(t>=rowMode.end+0.15){v.pause();rowMode=null;}}
      // no fim do último trecho mantido a prévia para e fica ali (não volta sozinha para o começo)
      else if(ranges.length&&!emRange(t)){const n=ranges.find(r=>r.s>t);if(n){if(sombraPronta(n))sombraTrocar();else v.currentTime=n.s;}else v.pause();}
    }
    if(!rowMode&&(!v.paused||v.tocando))sombraPreparar();
    $('ttime').textContent=rowMode?'trecho '+fmtT(t)+' · cortes não pulados':fmtT(src2ed(t))+' / '+fmtT(edDur);
    marcaPlay(!v.paused||!!v.tocando);
    const xAg=skDrag?skPos*edDur:src2ed(t);
    pintaAgulha(xAg,!skDrag&&Math.abs(xAg-lastAgX)>1e-3);lastAgX=xAg;
    const cur=items.find(i=>i.type==='row'&&i.start!=null&&t>=i.start&&t<=i.end)||null;
    // a fala e a palavra sob a agulha ficam destacadas, e o roteiro rola para mostrá-las
    if(cur!==lastPlaying){
      if(lastPlaying&&lastPlaying.el)lastPlaying.el.classList.remove('playing');
      if(cur&&cur.el){cur.el.classList.add('playing');seguirRoteiro(cur.el);}
      lastPlaying=cur;
    }
    let wEl=null;
    if(cur&&cur.el&&cur.words&&cur.words.length){const wi=cur.words.findIndex(w=>t>=w.s-0.02&&t<=w.e+0.08);if(wi>=0)wEl=cur.el.querySelector('.w[data-i="'+wi+'"]');}
    if(wEl!==lastWordEl){if(lastWordEl)lastWordEl.classList.remove('wnow');if(wEl)wEl.classList.add('wnow');lastWordEl=wEl;}
    pintaInsert(t,v);
    if(typeof pintaMotion==='function')pintaMotion(t,v);
  }
}
// prévia congelada: o tempo do vídeo anda (agulha anda) mas nenhum quadro novo aparece há mais de 1,2 s (decodificador
// travado, comum com 4K pesado). Reposiciona o vídeo no tempo atual, o que faz o navegador voltar a desenhar.
function vigiaQuadros(el,t){
  if(!el.getVideoPlaybackQuality||document.visibilityState!=='visible')return;const q=el.getVideoPlaybackQuality().totalVideoFrames,agora=performance.now();
  const s=el._vq;if(!s||q!==s.q||t<s.t-0.05){el._vq={q,t,ts:agora};return;}
  if(agora-s.ts>1200&&t-s.t>0.6){el._vq={q,t,ts:agora};el.currentTime=el.currentTime;}
}
// Inserts: o insert aparece por cima do apresentador só enquanto a agulha está no trecho dele, sincronizado com a prévia
function pintaInsert(t,main){
  let ov=prev.querySelector('.insov');
  let achou=null;
  // 05/12 noite (pedido do usuário): o preview respeita o que veio das etapas anteriores — no Motion os inserts também
  // aparecem (o canvas dos motions, z-index 3, fica por cima deles)
  if(modo==='ed'||modo==='mo')for(const it of items){if(it.type!=='row')continue;const rg=insRange(it);if(rg&&t>=rg[0]&&t<rg[1]){achou={it,rg};break;}}
  if(achou&&achou.it.v.kind==='yt'&&typeof ytPintaInsert==='function'){if(ov)ov.hidden=true;ytPintaInsert(achou.it,t,achou.rg,main);return;}
  if(typeof ytEsconder==='function')ytEsconder();
  let src=null,img=false;
  if(achou){const v=achou.it.v;
    if(v.kind==='stock'){const h=stockHit(v);if(h)src=(h.videos.small&&h.videos.small.url)||h.videos.tiny.url;}
    else if(v.kind==='up'){src=v.url||v.thumb;img=!v.isVideo||!v.url;}}
  if(!src){if(ov)ov.hidden=true;return;}
  if(!ov){ov=document.createElement('div');ov.className='insov';ov.onclick=()=>{if(main.paused)tocar();else main.pause();};prev.appendChild(ov);}
  if(ov.dataset.src!==src){ov.dataset.src=src;ov.innerHTML=img?'<img alt="">':'<video muted playsinline preload="auto"></video>';const m=ov.firstChild;m.src=src;}
  ov.hidden=false;
  const iv=ov.querySelector('video');
  if(iv){const want=Math.max(0,t-achou.rg[0]);const d=iv.duration;const alvo=isFinite(d)&&d>0?Math.min(want,d-0.05):want;
    if(iv.readyState>=1&&Math.abs(iv.currentTime-alvo)>(main.paused?0.04:0.3))iv.currentTime=alvo;
    if(main.paused){if(!iv.paused)iv.pause();}else if(iv.paused)iv.play().catch(()=>{});}
}
// clicar no insert (miniatura ou após a busca) leva a agulha para o começo do trecho dele, para ver como fica
function verInsert(it){
  const rg=insRange(it);if(!rg||!prontoPrevia())return false;
  let m=videoPrincipal();if(!m){prevDefault();m=videoPrincipal();}if(!m)return false;
  const ir=()=>{m.pause();rowMode=null;m.currentTime=rg[0]+0.02;};
  if(m.readyState>=1)ir();else m.addEventListener('loadedmetadata',ir,{once:true});
  return true;
}
requestAnimationFrame(playerTick);
// ---- botões tocar / pausar / do começo ----
function videoPrincipal(){return PV&&PV.els[0]&&PV.els[0].isConnected?PV:null;}
function tocar(){let v=videoPrincipal();if(!v){prevDefault();v=videoPrincipal();}if(!v)return;rowMode=null;
  if(ranges.length&&!emRange(v.currentTime)){const x=src2ed(v.currentTime);v.currentTime=x>=edDur-0.05?ranges[0].s:ed2src(x);}
  v.play().catch(()=>{});}
// um botão só: vira "Pausar" enquanto o vídeo toca e volta a "Tocar" quando para
function marcaPlay(tocando){const b=$('bPlay');if(b.classList.contains('ativo')===tocando)return;
  b.classList.toggle('ativo',tocando);b.querySelector('span').textContent=tocando?'Pausar':'Tocar';b.setAttribute('aria-label',tocando?'Pausar':'Tocar');b.title=tocando?'Pausar':'Tocar';}
$('bPlay').onclick=()=>{const v=videoPrincipal();if(v&&(!v.paused||v.tocando)){v.pause();marcaPlay(false);}else tocar();};
// expandir o preview: troca o layout (preview em cima, roteiro embaixo) nas duas etapas; a escolha fica salva
// no modo expandido o resumo + Validar (Cortes) e o resumo + Exportar (Inserts) vão para a linha dos botões do preview
const expSlot=document.createElement('div');expSlot.className='expslot';
const expCards=[...document.querySelectorAll('.left>.cutcard')].map(c=>({c,mark:document.createComment('lugar')}));
expCards.forEach(o=>o.c.parentNode.insertBefore(o.mark,o.c));
// vídeo vertical: os controles e a linha do tempo vão para uma faixa na largura toda (.vstrip); no expandido o resumo vai para
// baixo do texto (.vside). Cada peça volta ao lugar de origem (marcador) antes de ser reposicionada.
const vStrip=document.createElement('div');vStrip.className='card vstrip';
const vSide=document.createElement('div');vSide.className='vside';
const tlPecas=['.left .transport','.left .tzoombar','.left .tscroll','.left .legend'].map(s=>{const e=document.querySelector(s);const m=document.createComment('lugar');e.parentNode.insertBefore(m,e);return {c:e,mark:m};});
function ehVertical(){return !!(vid&&vid.w&&vid.h&&vid.h>vid.w*1.05);}
function arrumarLayout(){
  const ve=$('view-ed'),exp=ve.classList.contains('expandido'),vert=ve.classList.contains('vertical');
  const card1=document.querySelector('.left>.card');
  [...expCards,...tlPecas].forEach(o=>o.mark.parentNode.insertBefore(o.c,o.mark));
  expSlot.remove();vStrip.remove();vSide.remove();
  if(vert){
    document.querySelector('#view-ed .main').appendChild(vStrip);tlPecas.forEach(o=>vStrip.appendChild(o.c));
    // resumo, ordem das partes e Validar/Exportar ficam numa barra embaixo do texto (nos dois modos), e o vídeo fica sozinho à esquerda
    document.querySelector('#view-ed .right').appendChild(vSide);expCards.forEach(o=>vSide.appendChild(o.c));
  }
  // expandido horizontal (03/12): nada muda de lugar, igual ao layout normal; só o tamanho (CSS)
  try{lastAgX=-1;}catch(e){}
  setTimeout(ajustaPrev,0);
}
// a coluna da esquerda (layout normal) nunca passa da altura da tela: se o conteúdo não couber (ex.: lista de partes),
// o vídeo diminui; no vertical o vídeo também cresce para ocupar o espaço que sobra
function ajustaPrev(){
  const ve=$('view-ed'),p=$('prev'),L=document.querySelector('#view-ed .left');
  if(!p||!L||ve.hidden||matchMedia('(max-width:1100px)').matches)return;
  const pt=$('partes');p.style.width='';if(pt)pt.style.maxHeight='';L.style.overflowY='';
  if(ve.classList.contains('expandido')&&ve.classList.contains('vertical'))return;
  const vert=ve.classList.contains('vertical');
  const gap=parseFloat(getComputedStyle(L).rowGap)||12;
  // mede com os cartões que esticam (ex.: roteiro da Validação) no tamanho natural, senão o espaço que eles ocupam
  // parece faltar e o vídeo encolhe à toa
  const sobra=()=>{L.classList.add('medindo');const filhos=[...L.children].filter(c=>c.offsetParent!==null);
    const v=L.clientHeight-filhos.reduce((a,c)=>a+c.offsetHeight,0)-gap*Math.max(0,filhos.length-1)-2;L.classList.remove('medindo');return v;};
  let livre=sobra();
  if(!vert&&livre>=0)return;
  // 1) o vídeo ocupa o espaço que sobra (até um mínimo)
  const h=Math.max(vert?200:140,p.offsetHeight+livre);
  if(vert)p.style.width=Math.round(Math.min(h,innerHeight*0.8)*9/16)+'px';
  else p.style.width=Math.round(Math.min(L.clientWidth-24,h*16/9))+'px';
  // 2) se ainda não couber, a lista de partes ganha rolagem própria; 3) em último caso, a coluna rola
  livre=sobra();
  if(livre<0&&pt&&!pt.hidden){pt.style.maxHeight=Math.max(76,pt.offsetHeight+livre)+'px';livre=sobra();}
  if(livre<0)L.style.overflowY='auto';
}
addEventListener('resize',()=>setTimeout(ajustaPrev,50));
addEventListener('resize',()=>setTimeout(()=>tamEnq(),80));
function setExpandido(on){
  $('view-ed').classList.toggle('expandido',on);document.body.classList.toggle('ct-exp',on);const b=$('bExp');
  arrumarLayout();
  b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'Voltar ao layout normal':'Expandir o preview');b.title=b.getAttribute('aria-label');
  try{localStorage.setItem('ct-expandido',on?'1':'0');}catch(e){}
  try{lastAgX=-1;if(lastPlaying&&lastPlaying.el)seguirRoteiro(lastPlaying.el);}catch(e){}
}
$('bExp').onclick=e=>{e.stopPropagation();setExpandido(!$('view-ed').classList.contains('expandido'));};
// o botão fica no canto inferior direito do preview; o conteúdo do preview é trocado (vídeo, insert), então ele é recolocado
{const pv=$('prev'),be=$('bExp'),bq=$('bEnq');pv.appendChild(bq);pv.appendChild(be);
  new MutationObserver(()=>{if(bq.parentNode!==pv)pv.appendChild(bq);if(be.parentNode!==pv||pv.lastElementChild!==be)pv.appendChild(be);}).observe(pv,{childList:true});}
// enquadramento também nas etapas Cortes, Validação e Inserts: o mesmo editor da etapa 1, numa janela;
// vale para todas as etapas (a prévia e o XML usam o mesmo f.enq)
// a janela guarda como o enquadramento estava: "Aplicar enquadramento" mantém o que foi mexido; fechar no ✕ (ou fora) desfaz
let enqAntes=null,enqAplicado=false;
$('bEnq').onclick=e=>{e.stopPropagation();if(!fontes.length)return;if(PV)PV.pause();
  enqAntes=fontes.map(f=>f.enq?Object.assign({},f.enq):null);enqAplicado=false;
  const d=$('dlgEnq'),enq=$('enq');if(!fontes.includes(fonteSel))fonteSel=fontes[0];
  d.querySelector('.dlgbody').appendChild(enq);pintaChipsEnq();pintaEnq();if(d.showModal)d.showModal();else d.setAttribute('open','');tamEnq();};
function pintaChipsEnq(){const c=$('enqChips');if(!c)return;
  c.innerHTML=fontes.length>1?ordemPartes().map(i=>'<button type="button" class="'+(fontes[i]===fonteSel?'on':'')+'" data-i="'+i+'">Parte '+(i+1)+'</button>').join(''):'';
  c.querySelectorAll('button').forEach(b=>b.onclick=()=>{fonteSel=fontes[+b.dataset.i];pintaChipsEnq();pintaEnq();});}
// fechar a janela: aplicar=true mantém; senão volta ao que estava. Chamado direto (o evento "close" do <dialog> não é confiável)
function fecharEnq(aplicar){
  const d=$('dlgEnq');
  if(enqAntes){if(!aplicar){fontes.forEach((f,i)=>{f.enq=enqAntes[i]?Object.assign({},enqAntes[i]):undefined;});aplicaEnqPrevia();}
    enqAntes=null;const enq=$('enq'),fl=$('flist');fl.parentNode.insertBefore(enq,fl);pintaEnq();}
  if(d.open)d.close();
}
$('dlgEnq').addEventListener('close',()=>fecharEnq(enqAplicado));
$('dlgEnq').addEventListener('cancel',e=>{e.preventDefault();fecharEnq(false);});
$('fechaEnq').onclick=()=>fecharEnq(false);
$('dlgEnq').addEventListener('click',e=>{if(e.target===$('dlgEnq'))fecharEnq(false);});
try{if(localStorage.getItem('ct-expandido')==='1')setExpandido(true);}catch(e){}
$('bRestart').onclick=()=>{let v=videoPrincipal();if(!v){prevDefault();v=videoPrincipal();}if(!v)return;rowMode=null;v.currentTime=ranges.length?ranges[0].s:0;v.play().catch(()=>{});};
// ---- linha do tempo com agulha (tempo da versão cortada) ----
function fmtAg(x){x=Math.max(0,x||0);if(x<60)return x.toFixed(1).replace('.',',')+'s';const m=Math.floor(x/60);return m+':'+(x-m*60).toFixed(1).replace('.',',').padStart(4,'0');}
function pintaAgulha(x,seguir){
  const n=$('tneedle');if(!n)return;
  const p=edDur?Math.min(1,Math.max(0,x/edDur)):0;
  n.style.left=(p*100)+'%';$('ttip').textContent=fmtAg(x);
  if(seguir&&tzFator>1){const sc=$('tscroll'),px=p*$('tline').offsetWidth;
    if(px<sc.scrollLeft+30||px>sc.scrollLeft+sc.clientWidth-30)sc.scrollLeft=px-sc.clientWidth*0.15;}
  n.classList.toggle('borda-esq',p<0.06);n.classList.toggle('borda-dir',p>0.94);
  const tln=$('tline');tln.setAttribute('aria-valuenow',Math.round(x));tln.setAttribute('aria-valuemax',Math.round(edDur));tln.setAttribute('aria-valuetext',fmtAg(x)+' de '+fmtAg(edDur));
}
function pintaRegua(){
  const r=$('truler');if(!r)return;
  const D=edDur||0;if(!D){r.innerHTML='';return;}
  // o passo da régua segue o trecho visível (zoom): cerca de 8 rótulos na largura da tela
  const vis=D/(tzFator||1);
  const passos=[0.5,1,2,5,10,15,30,60,120,300];const step=passos.find(s=>s>=vis/8)||600;const minor=step>=1?step/5:0.1;
  const rot=x=>step<1?(x.toFixed(1).replace('.',',')+'s'):(x<60?Math.round(x)+'s':fmtT(x));
  let h='';const n=Math.round(D/minor);const W=($('tline')&&$('tline').offsetWidth)||800;
  for(let k=0;k<=n;k++){const x=k*minor;const mj=Math.abs(x/step-Math.round(x/step))<1e-6;const left=(x/D*100);
    h+='<i class="'+(mj?'mj':'')+'" style="left:'+left+'%"></i>';
    // rótulo só se couber inteiro antes do fim da linha do tempo
    if(mj&&left/100*W+38<=W)h+='<b style="left:'+left+'%">'+rot(x)+'</b>';}
  r.innerHTML=h;
  const tlb=$('tl');tlb.querySelectorAll('.tmk').forEach(x=>x.remove());
  // marca vermelha em cada ponto onde algo foi removido, com o que saiu e quanto tempo
  const fimV=fimTotal();
  const marcas=[];
  if(ranges.length&&ranges[0].s>0.3)marcas.push({x:0,a:0,b:ranges[0].s});
  for(let i=1;i<ranges.length;i++)marcas.push({x:ranges[i].acc,a:ranges[i-1].e,b:ranges[i].s});
  if(ranges.length&&fimV&&fimV-ranges[ranges.length-1].e>0.3)marcas.push({x:D,a:ranges[ranges.length-1].e,b:fimV});
  marcas.forEach(mk=>{
    const dur=Math.max(0,mk.b-mk.a-gapsEntre(mk.a,mk.b));if(dur<0.05)return;
    const txt=removidoEntre(mk.a,mk.b);
    const m=document.createElement('span');m.className='tmk'+(dur>=3?' grande':'');m.style.left=(mk.x/D*100)+'%';
    m.title='Removido: '+fmtAg(dur)+(txt?' · "'+txt+'"':' · pausa');tlb.appendChild(m);
  });
}
function removidoEntre(a,b){
  const partes=[];
  items.forEach(it=>{
    if(it.type!=='row'||it.start==null||it.end<a||it.start>b)return;
    if(it.silencio)return;
    if(it.words&&it.words.length)it.words.forEach(w=>{if(w.s>=a-0.05&&w.e<=b+0.05)partes.push(w.t);});
    else if(it.cut)partes.push(it.t);
  });
  const s=partes.join(' ');return s.length>90?s.slice(0,90)+'…':s;
}
(function(){
  const tln=$('tline');let drag=false;
  const ir=e=>{const v=videoPrincipal();const r=$('tl').getBoundingClientRect();
    const p=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));skPos=p;pintaAgulha(p*edDur);
    if(v&&v.readyState>=1){rowMode=null;v.currentTime=ed2src(p*edDur);}};
  tln.addEventListener('pointerdown',e=>{if(!edDur)return;drag=true;skDrag=true;tln.setPointerCapture(e.pointerId);tln.classList.add('arrastando');ir(e);});
  tln.addEventListener('pointermove',e=>{if(drag)ir(e);});
  const fim=()=>{drag=false;skDrag=false;tln.classList.remove('arrastando');};
  tln.addEventListener('pointerup',fim);tln.addEventListener('pointercancel',fim);
  tln.addEventListener('keydown',e=>{const v=videoPrincipal();if(!v||!edDur)return;
    const fr=1/((vid&&vid.fps)||29.97);
    const d={ArrowRight:e.shiftKey?5:fr,ArrowLeft:e.shiftKey?-5:-fr,Home:-1e9,End:1e9}[e.key];if(d==null)return;e.preventDefault();
    rowMode=null;v.pause();v.currentTime=ed2src(Math.min(edDur-0.01,Math.max(0,src2ed(v.currentTime)+d)));});
})();
// ---- zoom da linha do tempo ----
var tzFator=1;
function zoomMax(){return Math.max(1,(edDur||0)/5);}
function aplicaZoom(v,ancoraX){
  const sc=$('tscroll'),tln=$('tline'),sl=$('tzoom');
  v=Math.min(100,Math.max(0,v));sl.value=v;
  const antes=tln.offsetWidth||1,ancora=ancoraX==null?sc.clientWidth/2:ancoraX;
  const frac=(sc.scrollLeft+ancora)/antes;
  tzFator=Math.pow(zoomMax(),v/100);
  tln.style.width=(tzFator*100)+'%';
  $('tzv').textContent=(tzFator<10?tzFator.toFixed(1):Math.round(tzFator))+'x';
  pintaRegua();
  sc.scrollLeft=frac*tln.offsetWidth-ancora;
}
$('tzoom').addEventListener('input',()=>{const n=$('tneedle'),sc=$('tscroll');aplicaZoom(+$('tzoom').value,n.offsetLeft-sc.scrollLeft);});
$('tzMenos').onclick=()=>aplicaZoom(+$('tzoom').value-10,$('tneedle').offsetLeft-$('tscroll').scrollLeft);
$('tzMais').onclick=()=>aplicaZoom(+$('tzoom').value+10,$('tneedle').offsetLeft-$('tscroll').scrollLeft);
$('tscroll').addEventListener('wheel',e=>{
  if(!(e.ctrlKey||e.altKey))return; // Ctrl/Alt + roda do mouse = zoom, como nos editores
  e.preventDefault();const r=$('tscroll').getBoundingClientRect();
  aplicaZoom(+$('tzoom').value+(e.deltaY<0?8:-8),e.clientX-r.left);
},{passive:false});
// início (no vídeo original) da primeira parte mantida da fala, já com respiro e a folga do corte; null se a fala está toda cortada
function inicioFala(it){const g=keptGroups(it);if(!g.length)return null;
  const s=g[0].s,r=ranges.find(r=>s>=r.s-0.2&&s<=r.e);return r?Math.max(r.s,s-0.05):s;}
// (a prévia PV troca de arquivo sozinha quando o tempo cai em outra parte e espera ele carregar)
function tocarDe(t){
  if(!prontoPrevia())return;
  let v=videoPrincipal();if(!v){prevDefault();v=videoPrincipal();}if(!v)return;
  rowMode=null;v.currentTime=Math.max(0,t);v.play().catch(()=>{});
}
function seekTo(t,end){
  if(!prontoPrevia())return;
  let v=videoPrincipal();if(!v){prevDefault();v=videoPrincipal();}if(!v)return;
  rowMode={end};v.currentTime=Math.max(0,t-0.1);v.play().catch(()=>{});
}
$('pick').onclick=()=>{$('vidfile').value='';$('vidfile').click();};
$('trocar').onclick=()=>{upToken++;$('vidfile').value='';$('vidfile').click();};
// um ou mais vídeos; com vários, a ordem inicial das partes segue o nome do arquivo (parte_1, parte_2…)
function escolherVideos(lista){const fs=[...(lista||[])].filter(f=>/^video\//.test(f.type)||/\.(mxf|mov|mp4|mkv|avi|mts|m2ts|webm)$/i.test(f.name))
  .sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));if(fs.length)startUpload(fs);}
$('vidfile').onchange=()=>escolherVideos($('vidfile').files);
const drop=$('drop');
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>{escolherVideos(e.dataTransfer&&e.dataTransfer.files);});
$('goed').onclick=()=>go('cut');
$('enviar').onclick=()=>{if(lastFiles)startUpload(lastFiles,true);};
$('retry').onclick=()=>{if(lastFiles){$('semia').hidden=true;startUpload(lastFiles,true);}};
$('demo').onclick=()=>{vid=null;fontes=[];PV=null;ready=true;go('cut');};
$('st-up').onclick=()=>go('up');$('st-cut').onclick=()=>go('cut');$('st-val').onclick=()=>go('val');$('st-ed').onclick=()=>go('ed');$('st-mo').onclick=()=>go('mo');$('irMotion').onclick=()=>go('mo');
$('valida').onclick=()=>{validado=true;go('val');};
$('conferir').onclick=()=>{conferido=true;go('ed');};
['st-up','st-cut','st-val','st-ed','st-mo'].forEach(id=>$(id).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(id).click();}});
$('lang2').onchange=()=>{$('lang').value=$('lang2').value;$('lang').onchange&&$('lang').onchange();};
const _lang=$('lang');_lang.addEventListener('change',()=>{$('lang2').value=_lang.value;});
document.querySelectorAll('#spk button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#spk button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b);});});
const KEYS=[
  {id:'elevenlabs',n:'ElevenLabs',uso:'transcrição'},
  {id:'anthropic',n:'Anthropic ou OpenRouter',uso:'decupagem com IA'},
  {id:'pexels',n:'Pexels',uso:'vídeos de banco',off:true},
  {id:'pixabay',n:'Pixabay',uso:'vídeos de banco'},
  {id:'youtube',n:'YouTube Data API',uso:'vídeos Creative Commons'}
];
const keyVals={};
(function(){
  const box=$('keys');
  KEYS.forEach(k=>{
    const r=document.createElement('div');r.className='krow';
    r.innerHTML='<label for="key-'+k.id+'"><span>'+k.n+' <small>· '+k.uso+'</small></span><small class="kst">faltando</small></label>'+
      '<div class="kin"><input id="key-'+k.id+'" type="password" autocomplete="off" spellcheck="false" placeholder="Cole a chave aqui"><button type="button" aria-label="Mostrar chave '+k.n+'">Mostrar</button></div>';
    const inp=r.querySelector('input'),st=r.querySelector('.kst'),bt=r.querySelector('button');
    if(k.off){inp.disabled=true;bt.disabled=true;inp.placeholder='API com problemas no momento';st.textContent='desativada';r.style.opacity='.5';box.appendChild(r);return;}
    inp.oninput=()=>{keyVals[k.id]=inp.value.trim();st.textContent=keyVals[k.id]?(k.id==='anthropic'&&/^sk-or-/.test(keyVals[k.id])?'inserida · OpenRouter':'inserida'):'faltando';st.classList.toggle('set',!!keyVals[k.id]);keySum();};
    bt.onclick=()=>{const show=inp.type==='password';inp.type=show?'text':'password';bt.textContent=show?'Ocultar':'Mostrar';};
    box.appendChild(r);
  });
  const n=document.createElement('div');n.className='tsub';
  n.textContent='As chaves ficam só nesta aba, na memória do navegador. Não são salvas nem enviadas. Na versão final, elas ficam no servidor e os editores não as veem.';
  box.appendChild(n);
})();
// preenche as chaves salvas no PC (Salvar Chaves.bat), quando a página vem do servidor local
(async function(){
  if(!location.protocol.startsWith('http'))return;
  try{
    const r=await fetch('/chaves',{cache:'no-store'});if(!r.ok)return;
    const ch=await r.json();let n=0;
    KEYS.forEach(k=>{if(k.off||!ch[k.id])return;const inp=$('key-'+k.id);if(!inp||inp.value)return;inp.value=ch[k.id];inp.oninput&&inp.oninput();n++;});
    if(n){const box=$('keys');const av=document.createElement('div');av.className='tsub';av.style.color='var(--ok)';av.textContent='✓ '+n+' chave(s) preenchida(s) a partir do que está salvo neste computador.';box.insertBefore(av,box.children[1]);}
  }catch(e){}
})();
function keySum(){const act=KEYS.filter(k=>!k.off),c=act.filter(k=>keyVals[k.id]).length;const el=$('keyline');el.textContent=(c===act.length?'✓ ':'')+'chaves: '+c+' de '+act.length;el.className='okline'+(c===act.length?'':' wait');
  // bolinha na engrenagem: verde com todas as chaves, amarela se faltar alguma
  const g=$('gdot');if(g)g.className='gdot '+(c===act.length?'on':'falta');const b=$('bChaves');if(b)b.title='Chaves das APIs · '+c+' de '+act.length;}
// engrenagem do topo abre a janela das chaves; a linha "chaves: N de M" na lateral também abre
$('bChaves').onclick=()=>{const d=$('dlgChaves');if(d.showModal)d.showModal();else d.setAttribute('open','');};
$('fechaChaves').onclick=()=>$('dlgChaves').close();
$('dlgChaves').addEventListener('click',e=>{if(e.target===$('dlgChaves'))$('dlgChaves').close();});
$('keyline').style.cursor='pointer';$('keyline').title='Abrir as chaves';$('keyline').onclick=()=>$('bChaves').click();
keySum();
paintSteps('up');setProg(0);
const CT={
  referenciaXml:'C:/Users/gabri/Claude Cowork/Videos_CT/video_01.xml',
  pastaMogrt:'C:/Users/gabri/Claude Cowork/Videos_CT/MOGRT',
  template:{
    transicaoArquivo:'C:/Users/gabri/Projetos/Projetos Premiere/Projetos CRD/CT/template_ct/Stock and CC Libraries Downloads/Transicao_cima.mov',
    transicaoInicio:3.904,transicaoFimOffset:-1.101,
    vinhetaFinalArquivo:'C:/Users/gabri/Projetos/Projetos Premiere/Projetos CRD/CT/template_ct/vinheta_final.mp4',
    musica:{arquivo:'C:/Users/gabri/Projetos/Projetos Premiere/Projetos CRD/CT/template_ct/lose-51465.mp3',duracao:193.541,abaixaInicio:5.142,abaixaFim:6.938,nivelFala:0.0313101,nivelFinal:0.423122}
  },
  inicioConteudo:5.005
};
// exportação só com o vídeo decupado + inserts (sem trilha, vinhetas, transições, letterings, tratamento de áudio)
const SOMENTE_VIDEO=true;
const r3=x=>Math.round(x*1000)/1000;
function baixar(nome,obj){baixarTexto(nome,JSON.stringify(obj,null,2),'application/json');}
function baixarTexto(nome,texto,tipo){
  const blob=new Blob([texto],{type:tipo});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);
}
function exportar(){
  const msg=t=>{$('expmsg').textContent=t;const mm=$('moMsg');if(mm)mm.textContent=t;};
  if(!vid){msg('Envie um vídeo na etapa de upload antes de exportar.');return;}
  // o navegador não informa a pasta do vídeo: o servidor local acha os arquivos pelo nome + tamanho
  const pasta='C:/MIDIA_OFFLINE';
  // por enquanto (02/12) o XML leva só o vídeo decupado e os inserts: sem trilha, vinhetas, transições, letterings e tratamento
  // de áudio, que voltam numa etapa própria. Com isso o conteúdo começa no 0 (não há vinheta de abertura antes).
  // nome do XML (e da sequência): exatamente o nome do arquivo original, sem extensão (video_01.MP4 → video_01.xml);
  // com várias partes juntas: videoexported.xml
  const base=fontes.length>1?'videoexported':(fontes.length?fontes[0].name:vid.name).replace(/\.[^.]+$/,''),nome=base,OFF=SOMENTE_VIDEO?0:CT.inicioConteudo;
  const rows=items.filter(it=>it.type==='row'&&it.start!=null);
  const keep=rows.filter(it=>keptGroups(it).length).sort((a,b)=>a.start-b.start);
  if(!keep.length){msg('Não há falas mantidas para exportar.');return;}
  // cortes = os mesmos trechos que a prévia editada toca (falas e palavras mantidas)
  calcRanges();
  // cada corte vem de um arquivo (parte): o tempo T da prévia vira o tempo dentro daquele arquivo
  const fs=fontes.length?fontes:[Object.assign({off:0},vid)];
  const cortes=ranges.map(r=>{const fi=fontes.length?fonteDe(r.s):0,f=fs[fi],s=Math.max(r.s,f.off),e=Math.min(r.e,f.off+(f.dur||Infinity));
    return {seqInicio:r3(r.acc+(s-r.s)),seqFim:r3(r.acc+(e-r.s)),origemInicio:r3(s-f.off),camera:fi,_oIni:s,_oFim:e};}).filter(c=>c.seqFim>c.seqInicio);
  const seqDe=t=>{for(const c of cortes){if(t>=c._oIni-0.01&&t<=c._oFim+0.01)return OFF+c.seqInicio+(t-c._oIni);}return null;};
  keep.forEach(it=>{it._seq=seqDe(keptGroups(it)[0].s);});
  const cortesOut=cortes.map(c=>({seqInicio:c.seqInicio,seqFim:c.seqFim,origemInicio:c.origemInicio,camera:c.camera}));
  // enquadramento de cada parte → Movimento do Premiere: Escala = zoom × "preencher o quadro" da sequência (1920×1080);
  // Posição = deslocamento do centro (frações do quadro). Padrão CT para 4K: 113% → 56,5% e 0,031901.
  const cameras=fs.map(f=>{const cw=f.w||1920,ch=f.h||1080,e=f.enq||enqPadrao(f),cobre=Math.max(1920/cw,1080/ch);
    return {nome:f.name,tamanho:f.size||0,assinatura:f.assin||'',caminho:pasta+'/'+f.name,duracao:r3(f.dur||0),largura:cw,altura:ch,escala:r3(e.z*cobre*100),centroX:Math.round(e.ox*1e6)/1e6,centroY:Math.round(e.oy*1e6)/1e6};});
  const broll=[],pendentes=[],avisos=[],creditosYt=[];
  keep.forEach(it=>{
    if(it._seq==null)return;
    let ini=r3(it._seq),dur=Math.min(4,Math.max(3,it.end-it.start));
    // insert vindo de uma seleção de palavras: entra exatamente sobre elas (mesmo trecho da prévia e da linha do tempo)
    const ir=insRange(it);
    if(ir&&it.v.ini!=null){const a=seqDe(ir[0]),b=seqDe(ir[1]);if(a!=null&&b!=null&&b>a){ini=r3(a);dur=b-a;}}
    if(it.v.kind==='up'){
      const b={nome:it.v.name,tamanho:it.v.size||0,caminho:pasta+'/'+it.v.name,largura:it.v.w||1920,altura:it.v.h||1080,inicio:ini,fim:r3(ini+dur),nota:it.t.slice(0,80)};
      if(it.v.isVideo){b.duracao=r3(it.v.dur||dur);b.fps=29.97;if(b.duracao<b.fim-b.inicio)b.fim=r3(b.inicio+b.duracao);}
      broll.push(b);
    }else if(it.v.kind==='stock'&&arquivoBanco(it)){
      // vídeo do banco já baixado para a pasta "inserts" do projeto: entra no XML como um insert (achado pelo nome + tamanho)
      const a=arquivoBanco(it);const b={nome:a.nome,tamanho:a.tamanho,caminho:pasta+'/'+a.nome,largura:a.largura,altura:a.altura,inicio:ini,fim:r3(ini+dur),duracao:r3(a.duracao||dur),fps:29.97,nota:'Pixabay '+a.id+' · '+it.t.slice(0,70)};
      if(b.duracao<b.fim-b.inicio)b.fim=r3(b.inicio+b.duracao);broll.push(b);
    }else if(it.v.kind==='yt'&&arquivoBanco(it)){
      const a=arquivoBanco(it),hy=ytHit(it.v);const b={nome:a.nome,tamanho:a.tamanho,caminho:pasta+'/'+a.nome,largura:a.largura,altura:a.altura,inicio:ini,fim:r3(ini+dur),duracao:r3(a.duracao||dur),fps:29.97,nota:'YouTube CC '+hy.id+' · '+hy.canal+' · '+it.t.slice(0,60)};
      if(b.duracao<b.fim-b.inicio)b.fim=r3(b.inicio+b.duracao);broll.push(b);creditosYt.push({id:hy.id,titulo:hy.titulo,canal:hy.canal,link:'https://www.youtube.com/watch?v='+hy.id,licenca:'CC BY'});
    }else if(it.v.kind==='yt'){const hy=ytHit(it.v);if(hy)pendentes.push({termo:it.v.q,inicio:ini,fim:r3(ini+dur),youtube:{id:hy.id,link:'https://www.youtube.com/watch?v='+hy.id,inicioNoVideo:ytInicio(it.v)},nota:it.t.slice(0,80)});
    }else if(it.v.kind==='stock'){const hit=stockHit(it.v);pendentes.push({termo:it.v.q,inicio:ini,fim:r3(ini+dur),pixabay:hit?{id:hit.id,pagina:hit.pageURL,video:(hit.videos.large&&hit.videos.large.url)||hit.videos.medium.url}:null,nota:it.t.slice(0,80)});}
  });
  const plano={
    nome,referenciaXml:CT.referenciaXml,saidaXml:pasta+'/'+nome+'.xml',inicioConteudo:OFF,
    camera:cameras[0],cameras,
    cortes:cortesOut,broll,
    template:JSON.parse(JSON.stringify(CT.template)),
    brollDissolveQuadros:12,somenteVideo:SOMENTE_VIDEO,
    plataforma:SOMENTE_VIDEO?{geradoEm:new Date().toISOString(),idioma:$('lang2').value,somenteVideo:true,brollPixabayPendentes:pendentes,creditosYoutube:creditosYt}
      :{geradoEm:new Date().toISOString(),idioma:$('lang2').value,tratarAudio:$('audfx').checked,trilha:triSel,volumeTrilhaDb:triVol,vinhetaAbertura:vinSel.ab.on,vinhetaFechamento:vinSel.fe.on,brollPixabayPendentes:pendentes,creditosYoutube:creditosYt}
  };
  // motions (etapa Motion, 05/12): .mov com alfa já gerados pelo motion.js; entram numa faixa acima do apresentador
  if(typeof motionsParaPlano==='function')plano.motions=motionsParaPlano(OFF);
  plano.template.musica.nivelFala=Math.round(Math.pow(10,triVol/20)*1e7)/1e7;
  const graf=[];
  if(!SOMENTE_VIDEO&&vinSel.ab.on)graf.push({mogrt:'Vinheta',inicio:0,fim:OFF,faixaVideo:3,textos:{Titulo:vinTitle},tamanhoFonte:100,pontos:{'Posição':[0.071875,0.230556]},nota:'abertura'});
  keep.forEach(it=>{
    if(SOMENTE_VIDEO||it.lett==null||it._seq==null)return;
    const x=packs[0].items[it.lett];const txt=(it.ltxt!=null?it.ltxt:defText(it,it.lett)).trim();if(!txt)return;
    const ini=r3(it._seq),fd=it.end-it.start;
    if(x.k==='le'){const linhas=txt.split('\n').length;
      graf.push({mogrt:'Lettering-esquerda',inicio:ini,fim:r3(ini+Math.min(5,Math.max(3,fd))),faixaVideo:5,textos:{Texto:txt},tamanhoFonte:linhas>1?46:36,movimento:{escala:70,posicao:[0.199467,0.275907]},pontos:{Posicao:[0.420377,linhas>1?0.214076:0.28739]},dissolveSaida:11,volumeAudioDb:4,nota:'fala: '+it.t.slice(0,80)});}
    else{const linhas=txt.split('\n').length;
      graf.push({mogrt:'CaixaLateral-direita',inicio:ini,fim:r3(ini+Math.min(10,Math.max(5,fd+1))),faixaVideo:5,textos:{Textao:txt},tamanhoFonte:linhas<=6?58:linhas<=14?53:48,movimento:{escala:85,posicao:[0.822396,0.414815]},pontos:{'posicao-textao':[0.591012,Math.round((1185.5-33.5*linhas)/1057*1e6)/1e6]},dissolveSaida:12,nota:'fala: '+it.t.slice(0,80)});}
  });
  const graficos={video:nome,pastaMogrt:CT.pastaMogrt,faixaAudioPadrao:7,graficos:graf};
  const notas=[];
  if(!SOMENTE_VIDEO&&(!vinSel.ab.on||!vinSel.fe.on||!triSel))notas.push('o gerador atual ainda põe vinheta final e trilha sempre');
  if(pendentes.length)notas.push(pendentes.length+' vídeo(s) do Pixabay ainda não foram baixados e ficaram fora do XML (use "Baixar vídeos do banco" e exporte de novo)');
  const obs=notas.length?' Obs.: '+notas.join('; ')+'.':'';
  if(location.protocol.startsWith('http')){
    msg('Gerando o XML… (procurando o vídeo no computador)');$('exp').disabled=true;
    fetch('/exportar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plano,graficos})})
      .then(r=>r.json()).then(j=>{
        if(!j.ok||!j.xmlTexto){msg('Não deu para gerar o XML: '+(j.erro||j.relatorio||'erro desconhecido'));return;}
        baixarTexto(nome+'.xml',j.xmlTexto,'application/xml');
        if(graf.length)setTimeout(()=>baixar(nome+'_graficos.json',graficos),400);
        const off=[].concat(j.offline||[]);
        msg('Baixado '+nome+'.xml ('+cortesOut.length+' cortes'+(plano.motions&&plano.motions.length?', '+plano.motions.length+' motions na V3':'')+(graf.length?', '+graf.length+' gráficos em '+nome+'_graficos.json':'')+'). '
          +(off.length?'Não achei no computador: '+off.join(', ')+'. No Premiere, clique em "Localizar" quando ele pedir e aponte o arquivo; os outros da mesma pasta ele liga sozinho.'
                      :'O vídeo foi encontrado no computador e já vem ligado no XML.')+obs);
        // se o navegador bloquear o download automático, o link abaixo baixa com um clique
        const em=$('expmsg'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([j.xmlTexto],{type:'application/xml'}));a.download=nome+'.xml';
        a.className='lnk';a.textContent='⬇ Baixar o XML de novo';a.style.display='inline-block';a.style.marginTop='6px';em.appendChild(document.createElement('br'));em.appendChild(a);
      }).catch(e=>msg('Não deu para falar com o servidor local: '+e.message+'. Abra a plataforma pelo abrir_plataforma.ps1.'))
      .finally(()=>{$('exp').disabled=false;});
  }else{
    baixar(nome+'_plano.json',plano);setTimeout(()=>baixar(nome+'_graficos.json',graficos),400);
    msg('Baixados '+nome+'_plano.json e '+nome+'_graficos.json ('+cortesOut.length+' cortes, '+graf.length+' gráficos). Para gerar o XML direto, abra a plataforma pelo abrir_plataforma.ps1.'+obs);
  }
}
// com motions, gera os .mov antes (motion.js); sem motions é o export de sempre
// 05/12 (pedido do usuário): um botão só, "Exportar XML e Inserts" — se houver vídeos do banco escolhidos e ainda não
// baixados, baixa primeiro (pede a pasta do projeto do Premiere logo no clique) e depois gera o XML
$('exp').onclick=async()=>{const b=$('exp');if(b.dataset.ocupado)return;b.dataset.ocupado='1';
  try{const falta=insertsDoBanco().filter(it=>!arquivoBanco(it));
    if(falta.length){const ok=await baixarDoBanco(falta);if(!ok)return;}
    if(typeof exportarComMotions==='function')await exportarComMotions();else exportar();}
  finally{delete b.dataset.ocupado;}};
// ---- baixar os vídeos escolhidos no banco (Pixabay) para a pasta "inserts" do projeto do Premiere ----
// O navegador grava direto na pasta escolhida (File System Access API, Chrome/Edge). Na exportação, esses arquivos entram no
// XML como os inserts enviados: o servidor local os acha no PC pelo nome + tamanho.
function insertsDoBanco(){return items.filter(it=>it.type==='row'&&!it.cut&&it.v&&((it.v.kind==='stock'&&stockHit(it.v))||(it.v.kind==='yt'&&typeof ytHit==='function'&&ytHit(it.v)))&&rowKeepDur(it)>0);}
function arquivoBanco(it){if(it.v.kind==='yt')return it.v.arquivo&&it.v.arquivo.id===ytChave(it.v)?it.v.arquivo:null;const h=stockHit(it.v);return it.v.arquivo&&h&&it.v.arquivo.id===h.id?it.v.arquivo:null;}
function variantePixabay(h){const vs=['tiny','small','medium','large'].map(k=>h.videos[k]).filter(x=>x&&x.url);
  return vs.find(x=>x.width>=1920)||vs[vs.length-1];}
function nomeBanco(it,h){const slug=String(it.v.q||'insert').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40);
  return 'pixabay_'+h.id+(slug?'_'+slug:'')+'.mp4';}
function pintaBanco(){const b=$('exp');if(!b)return;const l=insertsDoBanco(),falta=l.filter(it=>!arquivoBanco(it)).length;
  b.title=falta?falta+' vídeo(s) do banco serão baixados para a pasta inserts do projeto do Premiere antes do XML':'';}
// devolve true se pode seguir para o XML (baixou, ou não havia pasta e foi para Downloads)
async function baixarDoBanco(lista){
  const msg=t=>{$('expmsg').innerHTML=t;};
  let pasta=null;
  if(window.showDirectoryPicker){
    msg('Escolha a pasta do projeto do Premiere: os '+lista.length+' vídeo(s) do banco vão para uma pasta <b>inserts</b> dentro dela.');
    try{const proj=await showDirectoryPicker({id:'ct-projeto-premiere',mode:'readwrite'});pasta=await proj.getDirectoryHandle('inserts',{create:true});pasta._proj=proj.name;}
    catch(e){if(e.name==='AbortError'){msg('Exportação cancelada: escolha a pasta do projeto do Premiere para salvar os inserts do banco.');return false;}msg('Não deu para abrir a pasta: '+esc(e.message||e));return false;}
  }
  let feitos=0,erros=[];
  for(const it of lista){
    if(it.v.kind==='yt'){const nome=ytNomeArq(it);msg('Baixando do YouTube (Creative Commons) '+(feitos+1)+' de '+lista.length+': '+esc(nome)+'…');
      try{const {blob,info}=await ytBaixarTrecho(it);
        if(pasta){const fh=await pasta.getFileHandle(nome,{create:true});const w=await fh.createWritable();await w.write(blob);await w.close();}else baixarBlob(nome,blob);
        it.v.arquivo={id:ytChave(it.v),nome,tamanho:blob.size,largura:info.largura,altura:info.altura,duracao:info.duracao};feitos++;}
      catch(e){erros.push(nome+' ('+(e.message||e)+')');}
      continue;}
    const h=stockHit(it.v),va=variantePixabay(h),nome=nomeBanco(it,h);
    msg('Baixando '+(feitos+1)+' de '+lista.length+': '+esc(nome)+'…');
    try{
      const r=await fetch(va.url);if(!r.ok)throw new Error('Pixabay respondeu '+r.status);const blob=await r.blob();
      if(pasta){const fh=await pasta.getFileHandle(nome,{create:true});const w=await fh.createWritable();await w.write(blob);await w.close();}
      else baixarBlob(nome,blob);
      it.v.arquivo={id:h.id,nome,tamanho:blob.size,largura:va.width||1920,altura:va.height||1080,duracao:h.duration||0};feitos++;
    }catch(e){erros.push(nome+' ('+(e.message||e)+')');}
  }
  // créditos dos vídeos do YouTube (CC BY exige crédito ao autor)
  const yts=insertsDoBanco().filter(it=>it.v.kind==='yt');
  if(yts.length){const txt=new Blob([ytCreditos(yts)],{type:'text/plain'});try{if(pasta){const fh=await pasta.getFileHandle('creditos_youtube.txt',{create:true});const w=await fh.createWritable();await w.write(txt);await w.close();}else baixarBlob('creditos_youtube.txt',txt);}catch(e){}}
  pintaBanco();
  msg((pasta?'✓ '+feitos+' insert(s) do banco salvos em <b>'+esc(pasta._proj)+'\\inserts</b>.':'✓ '+feitos+' insert(s) baixados para a pasta Downloads. Mova-os para uma pasta <b>inserts</b> dentro do projeto do Premiere.')
    +' Gerando o XML…'+(erros.length?' Não deu para baixar: '+esc(erros.join('; '))+'.':''));
  return true;}
function baixarBlob(nome,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);}
render();
(function(){
  const bd=$('th-dark'),bl=$('th-light'),root=document.documentElement,mq=matchMedia('(prefers-color-scheme: dark)');
  let saved=null;try{saved=localStorage.getItem('ct-tema');}catch(e){}
  if(saved==='dark'||saved==='light')root.setAttribute('data-theme',saved);
  const cur=()=>root.getAttribute('data-theme')||(mq.matches?'dark':'light');
  const paint=()=>{const d=cur()==='dark';bd.classList.toggle('on',d);bl.classList.toggle('on',!d);
    bd.setAttribute('aria-pressed',d);bl.setAttribute('aria-pressed',!d);trilhas.forEach(drawWave);};
  const set=n=>{root.setAttribute('data-theme',n);try{localStorage.setItem('ct-tema',n);}catch(e){}paint();};
  bd.onclick=()=>set('dark');bl.onclick=()=>set('light');
  mq.addEventListener&&mq.addEventListener('change',paint);
  paint();
})();
</script>
````

---

## 2. motion.js

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\prototipo\motion.js`
- Linhas: 935
- Etapa Motion: templates em Canvas, estilos, categorias, posições, gizmo, IA dos motions, legenda e export .mov.

````javascript
// ===== Etapa Motion (05/12/2026) =====
// Os motions são desenhados em Canvas 2D, em coordenadas 1920×1080, como função do tempo t (determinística):
// a mesma função desenha a miniatura dos templates, o preview por cima do vídeo e os quadros do export.
// No export cada quadro vira PNG → servidor local → ffmpeg monta um .mov ProRes 4444 com alfa, que entra no XML na V3.
// Usa os globais do index.html: items, rot, prev, tl, edDur, src2ed, videoPrincipal, prevDefault, tocar, modo, vid,
// fontes, r3, esc, textoMantido, exportar, $.

const MO_W=1920,MO_H=1080,MO_FPS=30000/1001,MO_SAI=0.45;
const MO_F='"Poppins","Segoe UI",Arial,sans-serif';
const MO_EST={
  ct:{n:'CT padrão',bg:'#343c42',tx:'#ffffff',ac:'#2b86bd',ac2:'#8fc6e8',num:'#8fc6e8',onAc:'#ffffff',tela:'rgba(52,60,66,.95)'},
  mn:{n:'Minimal',bg:'rgba(255,255,255,.96)',tx:'#15151a',ac:'#15151a',ac2:'#6b6b78',num:'#15151a',onAc:'#ffffff',tela:'rgba(255,255,255,.95)'},
  de:{n:'Destaque',bg:'#6d5ff0',tx:'#ffffff',ac:'#6fd3a0',ac2:'#c9fbe2',num:'#c9fbe2',onAc:'#15151a',tela:'rgba(109,95,240,.95)'}
};
let moList=[],moSeq=0,moSel=null,moSugSel=null,moTpl='let',moPrevTpl=null,moPrevT0=0,moRaf=0,moUlt=0,moIgn=new Set(),moSugs=[];
let moEstilo=(()=>{try{const s=localStorage.getItem('ct-moestilo');return MO_EST[s]?s:'ct';}catch(e){return 'ct';}})();
const moCache=new Map();   // chave do conteúdo → {caminho,tamanho,nome}
const moMed=document.createElement('canvas').getContext('2d');

// ---------- ajudantes de desenho ----------
const moCl=x=>Math.min(1,Math.max(0,x));
// Lettering = uma palavra só: com várias, fica a mais longa com mais de 3 letras (a palavra-chave), sem pontuação
function moUmaPalavra(s){const ws=String(s||'').trim().split(/\s+/).map(w=>w.replace(/^[«"“'(]+|[.,!?;:…»"”')]+$/g,'')).filter(Boolean);
  if(ws.length<2)return ws[0]||'';
  return ws.filter(w=>w.replace(/[^\p{L}\p{N}]/gu,'').length>3).sort((a,b)=>b.length-a.length)[0]||ws[0];}
const moEase=x=>1-Math.pow(1-moCl(x),3);
const moIn=(t,d,L)=>moEase((t-d)/L);
function moFont(c,px,peso){c.font=(peso||600)+' '+px+'px '+MO_F;}
function moWrap(c,s,maxW,px,peso){moFont(c,px,peso);const out=[];
  for(const par of String(s||'').split('\n')){if(!par.trim()){if(out.length)out.push('');continue;}
    let ln='';for(const w of par.trim().split(/\s+/)){const tt=ln?ln+' '+w:w;if(ln&&c.measureText(tt).width>maxW){out.push(ln);ln=w;}else ln=tt;}out.push(ln);}
  while(out.length&&out[out.length-1]==='')out.pop();return out;}
function moTw(c,s,px,peso){moFont(c,px,peso);return c.measureText(s||'').width;}
function moCirc(c,x,y,r,cor){if(r<=0)return;c.fillStyle=cor;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
function moRR(c,x,y,w,h,r,cor){if(w<=0||h<=0)return;c.fillStyle=cor;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
function moClip(c,x,y,w,h){c.beginPath();c.rect(x,y,Math.max(0,w),Math.max(0,h));c.clip();}
function moText(c,s,x,y,px,peso,cor,al,alpha){if(alpha!=null&&alpha<=0)return;c.save();if(alpha!=null)c.globalAlpha*=alpha;moFont(c,px,peso);c.fillStyle=cor;c.textAlign=al||'left';c.textBaseline='alphabetic';c.fillText(s,x,y);c.restore();}
// entrada com "passada" (passa um pouco do ponto e volta) — usada nos templates de 05/12 tarde
const moBack=x=>{x=moCl(x);const k=1.70158;return 1+(k+1)*Math.pow(x-1,3)+k*Math.pow(x-1,2);};
const moInB=(t,d,L)=>moBack((t-d)/L);
const moInOut=(t,d,L)=>{const x=moCl((t-d)/L);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
function moAlfa(cor,a){const m=String(cor).match(/^#([0-9a-f]{6})$/i);if(m){const n=parseInt(m[1],16);return 'rgba('+(n>>16)+','+(n>>8&255)+','+(n&255)+','+a+')';}
  const r=String(cor).match(/^rgba?\(([^)]+)\)$/);if(r){const p=r[1].split(',').slice(0,3).join(',');return 'rgba('+p+','+a+')';}return cor;}
function moTraco(c,pts,k,cor,lw){if(k<=0||pts.length<2)return;let tot=0;const seg=[];for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(l);tot+=l;}
  let r=tot*moCl(k);c.save();c.strokeStyle=cor;c.lineWidth=lw;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length&&r>0;i++){const f=Math.min(1,r/seg[i-1]);c.lineTo(pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f);r-=seg[i-1];}
  c.stroke();c.restore();}
function moItens(f,max){return String(f.itens||'').split('\n').map(s=>s.trim()).filter(Boolean).slice(0,max||5);}
// "molécula" da identidade CT: bolinha pequena + pescoço + bola grande
function moMolecula(c,x,y,k,P,esc){esc=esc||1;const a=moCl(k);if(a<=0)return;
  c.save();c.strokeStyle=P.ac2;c.lineWidth=9*esc;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x+(62*esc)*a,y);c.stroke();c.restore();
  moCirc(c,x,y,15*esc*a,P.ac2);moCirc(c,x+64*esc,y,36*esc*moIn(a,.25,.75),P.ac);}

// ---------- templates ----------
// cada um: n (nome), uso, dur (s), campos [[chave,rótulo,multilinha]], pos (aceita esquerda/direita), ent(campos) = fim da entrada,
// demo (campos de exemplo), draw(c,t,dur,campos,P)
const MO_TPL={
  // 05/12 noite (pedido do usuário): lettering de UMA palavra só (o desenho também corta, por garantia)
  let:{n:'Lettering',uso:'Uma palavra só',dur:3.5,pos:true,campos:[['texto','Palavra']],demo:{texto:'Segurança'},
    ent:()=>0.9,
    draw(c,t,d,f,P){const txt=moUmaPalavra(f.texto);const px=54,tw=Math.min(1250,moTw(c,txt,px)),W=tw+96,G=W+130;
      const X=f.pos==='dir'?MO_W-140-G:140,y=840;
      moMolecula(c,X+10,y,moIn(t,0,.4),P);
      const b=moIn(t,.2,.5),L=X+130;moRR(c,L,y-50,W*b,100,50,P.bg);
      c.save();moClip(c,L,y-60,W*b,120);moText(c,txt,L+48,y+19,px,600,P.tx,'left',moIn(t,.4,.4));c.restore();}},
  cx:{n:'Caixa lateral',uso:'Texto mais longo ou explicação',dur:6,campos:[['titulo','Título'],['texto','Texto',true]],demo:{titulo:'Equipamentos',texto:'Use sempre luvas, óculos de proteção e calçado fechado durante a prática.'},
    ent:f=>Math.min(1.8,.6+.07*moCxLinhas(f).ln.length+.35),
    draw(c,t,d,f,P){const W=760,Y=150,H=780,X=MO_W-W*moIn(t,0,.6);
      moRR(c,X,Y,W+60,H,[0,0,0,110],P.bg);
      for(let k=0;k<3;k++)moCirc(c,X+74+k*30,Y+72,9,P.ac);
      const L=moCxLinhas(f);let y=Y+170;
      L.tit.forEach((s,i)=>moText(c,s,X+70,y+i*68,56,600,P.tx,'left',moIn(t,.35,.4)));y+=L.tit.length*68-30;
      if(L.tit.length){c.fillStyle=P.ac;c.fillRect(X+70,y,90*moIn(t,.5,.4),6);y+=70;}else y=Y+150;
      L.ln.forEach((s,i)=>moText(c,s,X+70,y+i*L.lh,L.px,400,P.tx,'left',.94*moIn(t,.55+i*.07,.35)));}},
  tt:{n:'Título de bloco',uso:'Abre um novo assunto',dur:3.5,campos:[['rotulo','Rótulo'],['titulo','Título']],demo:{rotulo:'Parte 2',titulo:'Montagem do circuito'},
    ent:()=>0.95,
    draw(c,t,d,f,P){const rt=String(f.rotulo||'').toUpperCase(),ti=moWrap(c,f.titulo,1250,84);
      c.save();c.letterSpacing='6px';const rw=moTw(c,rt,32);c.restore();
      const tw=Math.max(rw,...ti.map(s=>moTw(c,s,84)),200),W=tw+150,H=150+ti.length*96,X=140,Y=(MO_H-H)/2;
      const a=moIn(t,0,.35),b=moIn(t,.15,.5),k=moIn(t,.4,.45);
      c.fillStyle=P.ac;c.fillRect(X,Y+H/2-H/2*a,14,H*a);
      c.save();moClip(c,X+14,Y,W*b,H);moRR(c,X+14,Y,W,H,[0,24,24,0],P.bg);
      c.translate(0,22*(1-k));c.save();c.letterSpacing='6px';moText(c,rt,X+74,Y+92,32,600,P.ac2,'left',k);c.restore();
      ti.forEach((s,i)=>moText(c,s,X+70,Y+178+i*96,84,600,P.tx,'left',k));c.restore();}},
  nb:{n:'Número em destaque',uso:'Dado, medida ou porcentagem',dur:3.5,campos:[['numero','Número'],['legenda','Legenda']],demo:{numero:'85%',legenda:'dos acidentes podem ser evitados'},
    ent:()=>1.15,
    draw(c,t,d,f,P){const W=560,H=460,Y=280,X=MO_W-120-W+80*(1-moIn(t,0,.55));c.save();c.globalAlpha*=moIn(t,0,.35);
      moRR(c,X,Y,W,H,40,P.bg);for(let k=0;k<3;k++)moCirc(c,X+56+k*28,Y+56,8,P.ac);
      const s=String(f.numero||''),m=s.match(/^(\D*?)(\d+(?:[.,]\d+)?)(.*)$/);let txt=s;
      if(m){const dec=(m[2].split(/[.,]/)[1]||'').length,v=parseFloat(m[2].replace(',','.'))*moIn(t,.2,.85);
        txt=m[1]+v.toFixed(dec).replace('.',m[2].includes(',')?',':'.')+m[3];}
      let px=190;while(px>70&&moTw(c,s,px)>W-80)px-=10;
      moText(c,txt,X+W/2,Y+90+px*.85,px,600,P.num,'center');
      moWrap(c,f.legenda,W-90,40,400).slice(0,3).forEach((l,i)=>moText(c,l,X+W/2,Y+150+px*.85+i*54,40,400,P.tx,'center',moIn(t,.5,.4)));
      c.restore();}},
  ls:{n:'Lista de tópicos',uso:'Passos ou itens (um por linha)',dur:6,campos:[['titulo','Título'],['itens','Itens (um por linha)',true]],demo:{titulo:'Antes de ligar',itens:'Confira as conexões\nUse os EPIs\nAvise a equipe'},
    ent:f=>Math.min(2.2,.5+.18*moLsItens(f).length+.4),
    draw(c,t,d,f,P){const W=820,X=120-60*(1-moIn(t,0,.55)),its=moLsItens(f).map(s=>moWrap(c,s,W-170,42,400));
      const nl=its.reduce((a,l)=>a+l.length,0),H=Math.min(820,170+nl*56+its.length*22),Y=(MO_H-H)/2;
      c.save();c.globalAlpha*=moIn(t,0,.35);moRR(c,X,Y,W,H,[0,0,90,0],P.bg);
      moText(c,f.titulo||'',X+70,Y+100,54,600,P.tx,'left',moIn(t,.25,.4));
      let y=Y+186;its.forEach((ls,k)=>{const a=moIn(t,.45+k*.18,.35);moCirc(c,X+82,y-14,13*a,P.ac);moCirc(c,X+82,y-14,5*a,P.ac2);
        ls.forEach((s,i)=>moText(c,s,X+120+20*(1-a),y+i*56,42,400,P.tx,'left',a));y+=ls.length*56+22;});
      c.restore();}},
  nc:{n:'Nome e cargo',uso:'Apresenta quem está falando',dur:4,pos:true,campos:[['nome','Nome'],['cargo','Cargo']],demo:{nome:'Ana Souza',cargo:'Docente de Eletrotécnica'},
    ent:()=>0.95,
    draw(c,t,d,f,P){const nw=moTw(c,f.nome,58),cw=moTw(c,f.cargo,36,400),W1=nw+90,W2=cw+70,G=130+Math.max(W1,W2);
      const X=f.pos==='dir'?MO_W-140-G:140,y=800,L=X+130;
      moMolecula(c,X+10,y+48,moIn(t,0,.4),P);
      const b=moIn(t,.2,.5),b2=moIn(t,.35,.5);
      moRR(c,L,y,W1*b,96,[18,18,18,0],P.bg);c.save();moClip(c,L,y,W1*b,96);moText(c,f.nome||'',L+45,y+66,58,600,P.tx,'left',moIn(t,.4,.4));c.restore();
      if(f.cargo){moRR(c,L,y+96,W2*b2,64,[0,0,18,18],P.ac);c.save();moClip(c,L,y+96,W2*b2,64);moText(c,f.cargo,L+35,y+141,36,400,P.onAc,'left',moIn(t,.55,.4));c.restore();}}},
  en:{n:'Encerramento',uso:'Fechamento do vídeo',dur:4,campos:[['titulo','Título'],['subtitulo','Subtítulo']],demo:{titulo:'Obrigado!',subtitulo:'Bons estudos'},
    ent:()=>1.0,
    draw(c,t,d,f,P){c.save();c.globalAlpha*=moIn(t,0,.45);c.fillStyle=P.tela;c.fillRect(0,0,MO_W,MO_H);c.restore();
      moMolecula(c,MO_W/2-60,410,moIn(t,.2,.5),P,1.6);
      const k=moIn(t,.4,.5);c.save();c.translate(0,26*(1-k));
      moText(c,f.titulo||'',MO_W/2,600,96,600,P.tx,'center',k);moText(c,f.subtitulo||'',MO_W/2,680,46,400,P.ac2,'center',moIn(t,.55,.45));c.restore();}},

  // ===== 10 templates de 05/12/2026 (pedido do usuário): os grafismos mais usados em vídeos explicativos do YouTube =====
  // (marca-texto/kinetic typography, callout, barra de progresso, comparação, etapas, citação, checklist, alerta,
  // "você sabia?" e máquina de escrever). Cada um tem um jeito de entrar diferente; os sons estão em motion_som.js.
  hl:{n:'Marca-texto',uso:'Frase com palavra destacada',dur:4,campos:[['texto','Frase'],['destaque','Palavra(s) destacada(s)']],demo:{texto:'Sempre desligue o disjuntor antes de começar',destaque:'desligue o disjuntor'},
    ent:f=>moHl(moMed,f).tH+.45,
    draw(c,t,d,f,P){const L=moHl(c,f),a=moIn(t,0,.3),hk=moIn(t,L.tH,.4);
      c.save();c.globalAlpha*=a;moRR(c,L.x0,L.y0+16*(1-a),L.W,L.H,26,P.bg);c.restore();
      // marca-texto: faixa levemente inclinada atrás das palavras destacadas, varrendo da esquerda para a direita
      if(hk>0)L.faixas.forEach(([x,y,w])=>{c.save();c.translate(x,y);c.rotate(-.014);moRR(c,-10,-L.px*.84,(w+20)*hk,L.px*1.1,8,P.ac);c.restore();});
      // palavras entram uma a uma, subindo (tipografia cinética)
      L.pal.forEach((p,i)=>{const k=moIn(t,.2+i*.09,.32);if(k<=0)return;c.save();c.translate(0,24*(1-k));
        moText(c,p.s,p.x,p.y,L.px,700,P.tx,'left',k);
        if(p.hl&&hk>0){c.save();moClip(c,p.fx-10,p.y-L.px*1.1,(p.fw+20)*hk,L.px*1.5);moText(c,p.s,p.x,p.y,L.px,700,P.onAc,'left',k);c.restore();}
        c.restore();});}},
  co:{n:'Callout',uso:'Aponta um detalhe da imagem',dur:4,pos:true,vivo:true,campos:[['rotulo','Rótulo'],['texto','Texto']],demo:{rotulo:'Disjuntor',texto:'Desligue antes de mexer no quadro'},
    ent:()=>1.05,
    draw(c,t,d,f,P){const s=f.pos==='esq'?-1:1,X=s>0?620:1300,Y=660,ex=X+s*120,ey=Y-120,hx=ex+s*150;
      const tit=String(f.rotulo||''),lin=moWrap(c,f.texto,520,36,400).slice(0,3);
      const W=Math.max(moTw(c,tit,50,700),...lin.map(l=>moTw(c,l,36,400)),120)+72,H=lin.length?114+lin.length*48:100,bx=s>0?hx:hx-W,by=ey-48;
      // ponto com pulso contínuo (o único template que segue animando depois de entrar)
      if(t>.3){const ph=((t-.3)%1.4)/1.4;c.save();c.globalAlpha*=(1-ph)*.85;c.strokeStyle=P.ac;c.lineWidth=5;c.beginPath();c.arc(X,Y,18+40*ph,0,Math.PI*2);c.stroke();c.restore();}
      const kp=moInB(t,0,.35);moCirc(c,X,Y,30*kp,P.bg);moCirc(c,X,Y,17*kp,P.ac);
      moTraco(c,[[X,Y],[ex,ey],[hx,ey]],moInOut(t,.2,.42),P.ac,6);
      const kb=moIn(t,.55,.35);if(kb<=0)return;c.save();moClip(c,s>0?bx:bx+W*(1-kb),by,W*kb,H);moRR(c,bx,by,W,H,18,P.bg);
      moText(c,tit,bx+36,by+66,50,700,P.tx,'left',moIn(t,.68,.3));
      lin.forEach((l,i)=>moText(c,l,bx+36,by+120+i*48,36,400,P.ac2,'left',moIn(t,.75+i*.06,.3)));c.restore();}},
  pb:{n:'Barra de progresso',uso:'Porcentagem ou meta',dur:4,campos:[['numero','Número (ex.: 75%)'],['legenda','Legenda']],demo:{numero:'75%',legenda:'da energia vira calor'},
    ent:()=>1.85,
    draw(c,t,d,f,P){const W=820,H=240,X=(MO_W-W)/2,Y=600+40*(1-moIn(t,0,.45));
      const s=String(f.numero||''),m=s.match(/(\d+(?:[.,]\d+)?)/),v=m?parseFloat(m[1].replace(',','.')):100;
      const pct=/%/.test(s)||v<=100?Math.min(100,v)/100:1,k=moInOut(t,.4,1.2);
      c.save();c.globalAlpha*=moIn(t,0,.35);moRR(c,X,Y,W,H,30,P.bg);
      let px=42;while(px>26&&moTw(c,f.legenda,px,600)>W-300)px-=2;
      moText(c,f.legenda||'',X+44,Y+88,px,600,P.tx,'left',moIn(t,.2,.35));
      // o número conta junto com a barra
      let txt=s||'100%';if(m){const dec=(m[1].split(/[.,]/)[1]||'').length;txt=s.replace(m[1],(v*k).toFixed(dec).replace('.',m[1].includes(',')?',':'.'));}
      let pn=76;while(pn>44&&moTw(c,s,pn,700)>250)pn-=4;
      moText(c,txt,X+W-44,Y+94,pn,700,P.num,'right');
      const bx=X+44,by=Y+150,bw=W-88,bh=34;moRR(c,bx,by,bw,bh,17,moAlfa(P.tx,.16));
      const fw=Math.max(bh*moCl(k*8),bw*pct*k);
      if(k>0){const g=c.createLinearGradient(bx,0,bx+bw,0);g.addColorStop(0,P.ac);g.addColorStop(1,P.ac2);moRR(c,bx,by,fw,bh,17,g);}
      const br=moCl((t-1.6)/.35);if(br>0&&br<1){c.save();c.globalAlpha*=1-br;moCirc(c,bx+fw,by+bh/2,18+30*br,P.ac2);c.restore();}
      c.restore();}},
  vs:{n:'Comparação',uso:'Antes × depois, certo × errado',dur:5.5,campos:[['rotulo','Rótulo da esquerda'],['texto','Texto da esquerda',true],['rotulo2','Rótulo da direita'],['texto2','Texto da direita',true]],
    demo:{rotulo:'Antes',texto:'Fios soltos e emendas expostas',rotulo2:'Depois',texto2:'Conexões firmes e isoladas'},
    ent:()=>1.0,
    draw(c,t,d,f,P){const CW=560,G=130,X1=(MO_W-2*CW-G)/2,X2=X1+CW+G;
      const l1=moWrap(c,f.texto,CW-90,40,400).slice(0,4),l2=moWrap(c,f.texto2,CW-90,40,400).slice(0,4);
      const H=150+Math.max(l1.length,l2.length,1)*54+20,Y=540-H/2;
      const card=(x,k,dx,bg,cr,cr2,rot,lin)=>{if(k<=0)return;c.save();c.globalAlpha*=moCl(k*1.4);c.translate(dx*(1-k),0);moRR(c,x,Y,CW,H,28,bg);
        c.save();c.letterSpacing='4px';moText(c,String(rot||'').toUpperCase(),x+45,Y+76,30,700,cr2);c.restore();
        c.fillStyle=cr2;c.fillRect(x+45,Y+96,60,5);
        lin.forEach((l,i)=>moText(c,l,x+45,Y+162+i*54,40,400,cr));c.restore();};
      card(X1,moIn(t,0,.5),-90,P.bg,P.tx,P.ac2,f.rotulo,l1);
      card(X2,moIn(t,.15,.5),90,P.ac,P.onAc,P.onAc,f.rotulo2,l2);
      const kv=moInB(t,.55,.4),cx=X1+CW+G/2;
      if(kv>0){moCirc(c,cx,540,60*kv,P.tx);moText(c,'VS',cx,540+14*kv,Math.max(1,40*kv),700,moAlfa(P.bg,1),'center');}}},
  et:{n:'Etapas',uso:'Passo a passo em sequência',dur:6,campos:[['titulo','Título'],['itens','Etapas (uma por linha)',true]],demo:{titulo:'Como trocar a tomada',itens:'Desligue o disjuntor\nRetire o espelho\nTroque os fios\nTeste'},
    ent:f=>.45+.32*Math.max(0,moItens(f,5).length-1)+.5,
    draw(c,t,d,f,P){const its=moItens(f,5),n=Math.max(1,its.length),Wl=n>1?Math.min(1400,(n-1)*380):0,X0=(MO_W-Wl)/2;
      const lw=n>1?Math.min(330,Wl/(n-1)-24):420,labs=its.map(s=>moWrap(c,s,lw,34,500).slice(0,3)),nl=Math.max(1,...labs.map(l=>l.length));
      const PW=Math.max(Wl+lw+80,moTw(c,f.titulo,50,700)+120),PH=270+nl*44,PX=(MO_W-PW)/2,PY=520-PH/2,Yc=PY+168;
      const a=moIn(t,0,.35);c.save();c.globalAlpha*=a;moRR(c,PX,PY+20*(1-a),PW,PH,30,P.bg);c.restore();
      moText(c,f.titulo||'',PX+50,PY+82,50,700,P.tx,'left',moIn(t,.15,.35));
      if(n>1){c.save();c.globalAlpha*=a;c.strokeStyle=moAlfa(P.tx,.22);c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(X0,Yc);c.lineTo(X0+Wl,Yc);c.stroke();c.restore();
        moTraco(c,[[X0,Yc],[X0+Wl,Yc]],moCl((t-.45)/(.32*(n-1))),P.ac,8);}
      its.forEach((s,k)=>{const tk=.45+k*.32,x=X0+(n>1?k*Wl/(n-1):0),kp=moInB(t,tk-.05,.32);
        moCirc(c,x,Yc,44*kp,P.ac);if(kp>0)moText(c,String(k+1),x,Yc+15*kp,Math.max(1,42*kp),700,P.onAc,'center');
        labs[k].forEach((l,i)=>moText(c,l,x,Yc+96+i*44,34,500,P.tx,'center',moIn(t,tk+.08,.3)));});}},
  qt:{n:'Citação',uso:'Frase marcante, norma ou autor',dur:5.5,campos:[['texto','Citação',true],['nome','Autor ou fonte']],demo:{texto:'A segurança não é um acessório, é parte do trabalho.',nome:'Norma Regulamentadora 10'},
    ent:f=>.55+moQt(f).length*.12+.45,
    draw(c,t,d,f,P){const lin=moQt(f),FQ='italic 500 54px Georgia,"Times New Roman",serif',lh=74;
      c.font=FQ;const tw=Math.max(...lin.map(l=>c.measureText(l).width),f.nome?moTw(c,String(f.nome).toUpperCase(),30,600)+110:0,300);
      const W=tw+220,H=110+lin.length*lh+(f.nome?80:20),X=(MO_W-W)/2,Y=540-H/2;
      const kb=moIn(t,0,.5);c.save();moClip(c,X,Y,W*kb,H);moRR(c,X,Y,W,H,[0,28,28,0],P.bg);c.fillStyle=P.ac;c.fillRect(X,Y,12,H);c.restore();
      const kq=moInB(t,.2,.4);if(kq>0){c.save();c.translate(X+96,Y+176);c.scale(kq,kq);c.font='700 230px Georgia,serif';c.fillStyle=P.ac;c.textAlign='center';c.fillText('“',0,0);c.restore();}
      lin.forEach((l,i)=>{const k=moIn(t,.55+i*.12,.4);if(k<=0)return;const yb=Y+70+i*lh;c.save();moClip(c,X+150,yb,W,lh+8);c.globalAlpha*=k;c.font=FQ;c.fillStyle=P.tx;c.textBaseline='alphabetic';c.fillText(l,X+156,yb+62+30*(1-k));c.restore();});
      if(f.nome){const k=moIn(t,.6+lin.length*.12,.4),yy=Y+110+lin.length*lh+30;c.save();c.globalAlpha*=k;c.fillStyle=P.ac2;c.fillRect(X+156,yy-11,50*k,4);c.restore();
        c.save();c.letterSpacing='3px';moText(c,String(f.nome).toUpperCase(),X+226,yy,30,600,P.ac2,'left',k);c.restore();}}},
  ck:{n:'Checklist',uso:'Itens conferidos um a um',dur:6,campos:[['titulo','Título'],['itens','Itens (um por linha)',true]],demo:{titulo:'Antes de energizar',itens:'Ferramentas guardadas\nEPIs conferidos\nÁrea sinalizada'},
    ent:f=>.75+.38*Math.max(0,moItens(f,5).length-1)+.4,
    draw(c,t,d,f,P){const W=780,its=moItens(f,5).map(s=>moWrap(c,s,W-190,40,500).slice(0,2)),nl=its.reduce((a,l)=>a+l.length,0);
      const H=164+nl*54+Math.max(0,its.length-1)*26,X=(MO_W-W)/2+70*(1-moIn(t,0,.45)),Y=540-H/2;
      c.save();c.globalAlpha*=moIn(t,0,.35);moRR(c,X,Y,W,H,28,P.bg);
      moText(c,f.titulo||'',X+50,Y+90,50,700,P.tx,'left',moIn(t,.2,.3));
      let y=Y+168;its.forEach((ls,k)=>{const ka=moIn(t,.4+k*.12,.3),tk=.75+k*.38,kc=moIn(t,tk,.22),bx=X+50,by=y-36;
        c.save();c.globalAlpha*=ka;c.strokeStyle=P.ac2;c.lineWidth=4;c.beginPath();c.roundRect(bx,by,46,46,11);c.stroke();
        if(kc>0){c.save();c.globalAlpha*=moCl(kc*2);moRR(c,bx-2,by-2,50,50,12,P.ac);c.restore();moTraco(c,[[bx+11,by+24],[bx+20,by+33],[bx+36,by+13]],moIn(t,tk+.06,.2),P.onAc,6);}
        ls.forEach((s,i)=>moText(c,s,bx+76,y+i*54,40,500,P.tx,'left',.55+.45*kc));c.restore();y+=ls.length*54+26;});
      c.restore();}},
  al:{n:'Atenção',uso:'Alerta de segurança ou cuidado',dur:4.5,campos:[['titulo','Título'],['texto','Texto']],demo:{titulo:'Atenção',texto:'Nunca trabalhe em circuito energizado'},
    ent:()=>1.0,
    // cores fixas de sinalização (amarelo/preto), em qualquer estilo
    draw(c,t,d,f,P){const AM='#ffc21a',ES='#1b1b1f',S=200,lin=moWrap(c,f.texto,760,38,400).slice(0,3),tit=String(f.titulo||'').toUpperCase();
      c.save();c.letterSpacing='4px';const tw=moTw(c,tit,52,700);c.restore();
      const W=Math.max(tw,...lin.map(l=>moTw(c,l,38,400)),300)+100,H=Math.max(S,132+lin.length*52),X=(MO_W-(S+W))/2,Y=540-H/2;
      const kp=moIn(t,.3,.4);
      if(kp>0){c.save();moClip(c,X+S-20,Y,(W+20)*kp,H);moRR(c,X+S-20,Y,W+20,H,[0,22,22,0],ES);
        c.save();moClip(c,X+S,Y,W,14);c.fillStyle=AM;c.fillRect(X+S,Y,W,14);c.fillStyle=ES;for(let x=X+S-20;x<X+S+W;x+=36){c.beginPath();c.moveTo(x,Y+14);c.lineTo(x+14,Y);c.lineTo(x+30,Y);c.lineTo(x+16,Y+14);c.fill();}c.restore();
        c.save();c.letterSpacing='4px';moText(c,tit,X+S+50,Y+90,52,700,AM,'left',moIn(t,.55,.3));c.restore();
        lin.forEach((l,i)=>moText(c,l,X+S+50,Y+144+i*52,38,400,'#ffffff','left',moIn(t,.65+i*.06,.3)));c.restore();}
      // ícone: quadrado amarelo com o triângulo, entra com passada e treme
      const ks=moInB(t,0,.38),sh=t>.3&&t<.85?Math.sin((t-.3)*40)*.09*(1-(t-.3)/.55):0;
      if(ks>0){c.save();c.translate(X+S/2,Y+H/2);c.rotate(sh);c.scale(ks,ks);moRR(c,-S/2,-S/2,S,S,26,AM);
        c.fillStyle=ES;c.strokeStyle=ES;c.lineWidth=14;c.lineJoin='round';c.beginPath();c.moveTo(0,-60);c.lineTo(66,52);c.lineTo(-66,52);c.closePath();c.stroke();c.fill();
        moRR(c,-7,-22,14,44,7,AM);moCirc(c,0,36,8,AM);c.restore();}}},
  qz:{n:'Você sabia?',uso:'Curiosidade ou dica rápida',dur:5,campos:[['rotulo','Chamada'],['texto','Texto',true]],demo:{rotulo:'Você sabia?',texto:'O choque elétrico pode acontecer mesmo com baixa tensão.'},
    ent:f=>.6+Math.min(5,moWrap(moMed,f.texto,610,40,400).length)*.08+.3,
    draw(c,t,d,f,P){const W=760,lin=moWrap(c,f.texto,W-150,40,400).slice(0,5),H=154+lin.length*56,X=(MO_W-W)/2,Y=540-H/2;
      // cartão "estoura" a partir do selo (passada), selo gira entrando
      const kc=moInB(t,0,.45),ox=X+50,oy=Y+20;
      if(kc>0){c.save();c.translate(ox,oy);c.scale(kc,kc);c.translate(-ox,-oy);moRR(c,X,Y,W,H,30,P.bg);c.restore();}
      const kb=moInB(t,.12,.5);if(kb>0){c.save();c.translate(ox,oy);c.rotate((1-kb)*-Math.PI);c.scale(kb,kb);moCirc(c,0,0,64,P.ac);moText(c,'?',0,30,84,700,P.onAc,'center');c.restore();}
      moText(c,f.rotulo||'',X+140,Y+80,46,700,P.ac2,'left',moIn(t,.4,.3));
      lin.forEach((l,i)=>moText(c,l,X+60,Y+160+i*56,40,400,P.tx,'left',moIn(t,.6+i*.08,.3)));}},
  tw:{n:'Máquina de escrever',uso:'Termo técnico e definição',dur:5,campos:[['titulo','Termo'],['texto','Definição',true]],demo:{titulo:'Disjuntor',texto:'Dispositivo que desliga o circuito sozinho quando a corrente passa do limite.'},
    ent:f=>moTwT(f).fim+.75,
    draw(c,t,d,f,P){const T=moTwT(f),MF='700 76px "Consolas","Courier New",monospace';
      c.font=MF;const termW=c.measureText(T.s).width,lin=moWrap(c,f.texto,900,38,400).slice(0,4);
      const W=Math.max(termW+60,...lin.map(l=>moTw(c,l,38,400)),360)+110,H=lin.length?184+lin.length*54:150,X=(MO_W-W)/2,Y=540-H/2;
      const a=moIn(t,0,.25);c.save();c.globalAlpha*=a;moRR(c,X,Y,W,H,22,P.bg);c.fillStyle=P.ac;c.fillRect(X,Y+26,8,H-52);c.restore();
      // digita letra por letra; o cursor pisca no fim e some antes do quadro parado
      const nc=t<T.ini?0:Math.min(T.s.length,Math.floor((t-T.ini)/T.pc)+1),vis=T.s.slice(0,nc);
      c.save();c.font=MF;c.fillStyle=P.tx;c.textBaseline='alphabetic';c.fillText(vis,X+55,Y+108);const cw=c.measureText(vis).width;c.restore();
      if(t>T.ini-.25&&t<T.fim+.4&&(t<T.fim||Math.floor(t*5)%2===0))moRR(c,X+62+cw,Y+46,30,70,3,P.ac);
      const ku=moIn(t,T.fim,.35);if(ku>0){c.fillStyle=P.ac;c.fillRect(X+55,Y+128,termW*ku,5);}
      lin.forEach((l,i)=>moText(c,l,X+55,Y+192+i*54,38,400,P.tx,'left',.92*moIn(t,T.fim+.1+i*.07,.3)));}}
};
// layouts calculados dos templates novos (guardados por conteúdo)
const moMemoM=new Map();
function moMemo(nome,k,fn){const kk=nome+'|'+k;if(moMemoM.has(kk))return moMemoM.get(kk);const v=fn();if(moMemoM.size>300)moMemoM.clear();moMemoM.set(kk,v);return v;}
function moHl(c,f){return moMemo('hl',JSON.stringify([f.texto,f.destaque]),()=>{
  const px=72,maxW=1200,lh=100,sp=moTw(c,' ',px,700),ws=String(f.texto||'').trim().split(/\s+/).filter(Boolean),nz=ws.map(moNorm);
  // destaca a sequência exata do campo "destaque"; sem achar, as palavras (com mais de 2 letras) que aparecem nele
  const al=String(f.destaque||'').split(/\s+/).map(moNorm).filter(Boolean),hl=ws.map(()=>false);
  if(al.length){let ok=false;for(let a=0;a+al.length<=ws.length&&!ok;a++)if(al.every((x,j)=>nz[a+j]===x)){for(let j=0;j<al.length;j++)hl[a+j]=true;ok=true;}
    if(!ok)nz.forEach((x,i)=>{if(x.length>2&&al.includes(x))hl[i]=true;});}
  const lin=[[]];let lw=0;
  ws.forEach((w,i)=>{const ww=moTw(c,w,px,700);if(lin[lin.length-1].length&&lw+sp+ww>maxW){lin.push([]);lw=0;}const L=lin[lin.length-1];lw+=(L.length?sp:0)+ww;L.push({s:w,w:ww,hl:hl[i]});});
  const W=Math.max(200,...lin.map(L=>L.reduce((a,p,i)=>a+p.w+(i?sp:0),0)))+110,H=lin.length*lh+70,x0=(MO_W-W)/2,y0=760-H;
  const pal=[],faixas=[];
  lin.forEach((L,li)=>{let x=x0+55,fa=null,ult=-2;const y=y0+35+li*lh+px*.82;
    L.forEach((p,i)=>{if(i)x+=sp;p.x=x;p.y=y;
      if(p.hl){if(fa&&ult===i-1)fa[2]=x+p.w-fa[0];else{fa=[x,y,p.w];faixas.push(fa);}ult=i;p.fa=fa;}
      pal.push(p);x+=p.w;});});
  pal.forEach(p=>{if(p.fa){p.fx=p.fa[0];p.fw=p.fa[2];}});
  return {px,pal,faixas,x0,y0,W,H,tH:.2+pal.length*.09+.15};});}
function moQt(f){return moMemo('qt',String(f.texto||''),()=>{moMed.font='italic 500 54px Georgia,"Times New Roman",serif';const out=[];let ln='';
  for(const w of String(f.texto||'').trim().split(/\s+/).filter(Boolean)){const tt=ln?ln+' '+w:w;if(ln&&moMed.measureText(tt).width>1000){out.push(ln);ln=w;}else ln=tt;}
  if(ln)out.push(ln);return out.slice(0,4);});}
function moTwT(f){const s=String(f.titulo||'').trim().slice(0,40);return {s,ini:.3,pc:.06,fim:.3+s.length*.06};}
function moCxLinhas(f){const tit=moWrap(moMed,f.titulo,620,56).slice(0,2);let px=40,lh=58,ln;
  for(;;){ln=moWrap(moMed,f.texto,620,px,400);const caber=Math.floor((780-(tit.length?tit.length*68+150:150)-40)/lh);if(ln.length<=caber||px<=28){ln=ln.slice(0,Math.max(1,caber));break;}px-=4;lh=Math.round(px*1.45);}
  return {tit,ln,px,lh};}
function moLsItens(f){return String(f.itens||'').split('\n').map(s=>s.trim()).filter(Boolean).slice(0,6);}
function moEnt(m){return MO_TPL[m.tpl].ent(m.campos||{});}
function moEstatico(m,t){if(MO_TPL[m.tpl].vivo)return false;return t>=moEnt(m)+0.02&&t<=m.dur-MO_SAI-0.02;}
// medidas guardadas valem para a fonte carregada: quando o Poppins termina de carregar, mede de novo
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',()=>{moMemoM.clear();moBBoxCache.clear();});
// desenha um motion no tempo local t (0..dur), já com a saída (fade + leve deslocamento) aplicada
function moDesenha(c,m,t,est){const T=MO_TPL[m.tpl];if(!T||t<0||t>m.dur)return;const P=MO_EST[est||moEstilo];
  const o=1-moEase((t-(m.dur-MO_SAI))/MO_SAI);if(o<=0)return;
  c.save();c.globalAlpha=o;try{const x=moXfEf(m);if(x){c.translate(x.x||0,x.y||0);c.scale(x.s||1,x.s||1);}T.draw(c,t,m.dur,m.campos||{},P);}finally{c.restore();}}

// ---------- posição/tamanho (gizmo no preview, 05/12) ----------
// m.xf = {x,y,s}: desloca (em px de 1920×1080) e escala a partir do canto superior esquerdo. Vale no preview e no .mov.
// Sem m.xf, vale o PADRÃO do template (MO_ANC): tamanho fixo e encostado nas margens padronizadas, calculado pelo
// conteúdo real de cada motion — assim todos entram na mesma altura e a mesma distância das bordas, seja qual for o texto.
// Posições e tamanhos definidos pelo usuário em 05/12 (prints), com as margens alinhadas:
// Área da legenda (05/12, pedido do usuário): nenhum template fica por padrão em cima dela. A legenda do preview usa os
// mesmos números (6% acima da base, fonte 4,6% da altura, até 2 linhas com entrelinha 1,3); a base dos motions fica
// acima dela com 24 px de folga → ~220 px em 1080.
const MO_LEG={base:.06,fonte:.046,linhas:2,lh:1.3};
const MO_LEG_TOPO=Math.ceil(MO_H*(MO_LEG.base+MO_LEG.linhas*MO_LEG.lh*MO_LEG.fonte));   // altura que a legenda ocupa, de baixo
const MO_MARGEM={lado:96,topo:108,base:MO_LEG_TOPO+24};   // px em 1920×1080: laterais 5% da largura, topo 10% da altura
const MO_ANC={
  // 05/12 noite (pedido do usuário): todos entram EM CIMA, alinhados ao topo; só o Nome e cargo fica embaixo
  let:{s:.76,h:'esq',v:'topo'},   // Lettering (uma palavra): em cima à esquerda
  nc:{s:.84,h:'esq',v:'base'},    // Nome e cargo: embaixo à esquerda (o único que fica embaixo)
  tt:{s:.61,h:'esq',v:'topo'},    // Título de bloco: em cima à esquerda
  ls:{s:.80,h:'esq',v:'topo'},    // Lista de tópicos: em cima à esquerda
  nb:{s:.82,h:'dir',v:'topo'},    // Número em destaque: em cima à direita
  cx:{s:.78,h:'borda',v:'topo'},  // Caixa lateral: encostada na borda direita (desenho próprio), topo alinhado aos outros
  // 05/12 noite (pedido do usuário): NENHUM por padrão no centro (rosto da apresentadora) — só esquerda ou direita,
  // nas margens padrão, e no máximo MO_LARG_MAX de largura (ver moXfAuto). v 'meio' = centro entre o topo e a legenda
  hl:{s:.80,h:'esq',v:'topo'},    // Marca-texto: em cima à esquerda
  co:{s:.80,h:'dir',v:'meio'},    // Callout: no meio da altura, à direita; o editor arrasta o ponto até o detalhe
  pb:{s:.86,h:'dir',v:'topo'},    // Barra de progresso: em cima à direita
  vs:{s:.80,h:'esq',v:'topo'},    // Comparação: em cima à esquerda (encolhe até caber na largura máxima)
  et:{s:.80,h:'esq',v:'topo'},    // Etapas: em cima à esquerda (encolhe até caber na largura máxima)
  qt:{s:.60,h:'esq',v:'topo'},    // Citação: em cima à esquerda (60%, perto dos 59% que o usuário ajustou)
  ck:{s:.74,h:'dir',v:'topo'},    // Checklist: em cima à direita
  al:{s:.82,h:'dir',v:'topo'},    // Atenção: em cima à direita
  qz:{s:.74,h:'dir',v:'topo'},    // Você sabia?: em cima à direita
  tw:{s:.74,h:'esq',v:'topo'},    // Máquina de escrever: em cima à esquerda
};                                // Encerramento: tela cheia, sem ajuste
// largura máxima de um motion encostado na lateral: da margem (96 px) até ~130 px antes do centro → não chega ao rosto
const MO_LARG_MAX=720;
function moXfAuto(m){const a=MO_ANC[m.tpl];if(!a)return null;const b=moBBox(m).t;let s=a.s;
  if(a.h==='esq'||a.h==='dir'){const w=(b.x1-b.x0)*s;if(w>MO_LARG_MAX)s=Math.round(s*MO_LARG_MAX/w*1000)/1000;}
  let h=a.h;if(MO_TPL[m.tpl].pos&&m.campos&&m.campos.pos==='dir'&&h==='esq')h='dir';
  const x=h==='esq'?MO_MARGEM.lado-b.x0*s:h==='dir'?MO_W-MO_MARGEM.lado-b.x1*s:h==='centro'?MO_W/2-(b.x0+b.x1)/2*s:MO_W-b.x1*s;
  const y=a.v==='topo'?MO_MARGEM.topo-b.y0*s:a.v==='meio'?(MO_MARGEM.topo+MO_H-MO_MARGEM.base)/2-(b.y0+b.y1)/2*s:MO_H-MO_MARGEM.base-b.y1*s;
  return {x:Math.round(x),y:Math.round(y),s};}
const MO_XF0={x:0,y:0,s:1};
let moMedindo=false;   // durante a medição da caixa o desenho sai sem deslocamento
function moXfEf(m){if(moMedindo)return null;return m.xf||moXfAuto(m);}
// ajuste do usuário por template (gizmo no preview do template) — por cima do padrão; "Restaurar" volta ao padrão
// ct-moxf4 (05/12 noite): templates cuja posição padrão mudou perdem o ajuste antigo salvo — os que desceram para o topo
// (ct-moxf2 → 3) e os que saíram do centro (3 → 4)
let moXfTpl=(()=>{try{localStorage.removeItem('ct-moxf');let j=localStorage.getItem('ct-moxf4');
  if(j==null){const v3=localStorage.getItem('ct-moxf3'),o=JSON.parse(v3||localStorage.getItem('ct-moxf2')||'{}')||{};
    (v3?[]:['let','hl','pb','qz','tw']).concat(['hl','co','vs','et','al']).forEach(k=>delete o[k]);
    ['ct-moxf2','ct-moxf3'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('ct-moxf4',JSON.stringify(o));return o;}
  return JSON.parse(j)||{};}catch(e){return {};}})();
function moXfDe(tpl){const x=moXfTpl[tpl];return x?{x:x.x,y:x.y,s:x.s}:undefined;}
function moXfSalvar(){try{localStorage.setItem('ct-moxf4',JSON.stringify(moXfTpl));}catch(e){}}
function moTEstatico(m){return Math.max(0.05,Math.min(m.dur-MO_SAI-0.05,moEnt(m)+0.05));}
// caixa do desenho (sem o xf), achada pelos pixels de um quadro parado; guardada por conteúdo
const moBBoxCache=new Map();let moBBoxCv=null;
function moBBox(m){const k=JSON.stringify([m.tpl,m.campos,moEstilo]);if(moBBoxCache.has(k))return moBBoxCache.get(k);
  const W=960,H=540;if(!moBBoxCv){moBBoxCv=document.createElement('canvas');moBBoxCv.width=W;moBBoxCv.height=H;}
  const c=moBBoxCv.getContext('2d',{willReadFrequently:true});c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);c.setTransform(.5,0,0,.5,0,0);
  moMedindo=true;try{moDesenha(c,{tpl:m.tpl,campos:m.campos,dur:m.dur},moTEstatico(m));}finally{moMedindo=false;}
  const d=c.getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>12){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  // t = caixa justa (alinhamento nas margens); x0..y1 = com folga de 6 px (gizmo)
  const t=x1<0?{x0:760,y0:440,x1:1160,y1:640}:{x0:x0*2,y0:y0*2,x1:(x1+1)*2,y1:(y1+1)*2};
  const b={x0:t.x0-6,y0:t.y0-6,x1:t.x1+6,y1:t.y1+6,t};
  if(moBBoxCache.size>200)moBBoxCache.clear();moBBoxCache.set(k,b);return b;}
function moBoxTela(m){const b=moBBox(m),x=moXfEf(m)||MO_XF0,s=x.s||1;return {x0:b.x0*s+(x.x||0),y0:b.y0*s+(x.y||0),x1:b.x1*s+(x.x||0),y1:b.y1*s+(x.y||0),b,s};}

// ---------- campos padrão a partir da fala ----------
function moBandaDe(it){const k=items.indexOf(it);let n=0,b=null;for(let j=0;j<=k;j++)if(items[j].type==='band'){n++;if(j<=k)b=items[j];}return {b,n};}
const MO_NUM=/\b(\d+(?:[.,]\d+)?\s*%?|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta|cem|cento|duzent\w+|trezent\w+|mil|milh(?:ão|ões)|metade|dobro|triplo)\b/i;
function moTextoDesde(it,wi){if(!it.words||!it.words.length)return it.t||'';return it.words.slice(wi||0).filter(w=>!w.cut).map(w=>w.t).join(' ').replace(/\s+([,.;:?!…])/g,'$1');}
function moCamposPadrao(tpl,it,wi){const tx=moTextoDesde(it,wi).trim(),limpo=tx.replace(/[.,!?;:…]+$/,''),curta=limpo.split(/\s+/).slice(0,5).join(' ');
  const {b,n}=moBandaDe(it),bn=(b&&b.name||'').trim();
  switch(tpl){
    case 'let':return {texto:moUmaPalavra(curta),pos:'esq'};
    case 'cx':return {titulo:bn||'Destaque',texto:tx};
    case 'tt':return {rotulo:'Parte '+Math.max(1,n),titulo:bn||curta};
    case 'nb':{const m=tx.match(MO_NUM);const num=m?m[1].replace(/\s+/g,''):'100%';
      const leg=m?tx.slice(m.index+m[0].length).replace(/^[\s,.:%-]+/,'').split(/\s+/).slice(0,6).join(' ').replace(/[.,!?;:]+$/,''):curta;return {numero:num,legenda:leg};}
    case 'ls':{const its=limpo.split(/,|;|\s+e\s+/).map(s=>s.trim()).filter(s=>s.length>2).slice(0,4);return {titulo:bn||'Tópicos',itens:(its.length?its:[curta]).join('\n')};}
    case 'nc':return {nome:'Nome do docente',cargo:'Docente SENAI',pos:'esq'};
    case 'en':return {titulo:'Obrigado!',subtitulo:'Bons estudos'};
  }return moCamposNovos(tpl,tx,bn);}
// campos dos templates de 05/12 tarde a partir de um texto (rascunho na hora e quando a IA não responde)
function moCamposNovos(tpl,txt,bn){const tx=String(txt||'').trim(),limpo=tx.replace(/[.,!?;:…]+$/,''),ws=limpo.split(/\s+/).filter(Boolean);
  const itens=()=>{const its=limpo.split(/,|;|\s+e\s+/).map(s=>s.trim()).filter(s=>s.length>2).slice(0,5);return (its.length?its:[limpo]).join('\n');};
  switch(tpl){
    case 'hl':{const fr=ws.slice(0,8);const lg=fr.filter(w=>moNorm(w).length>3).sort((a,b)=>b.length-a.length)[0]||fr[0]||'';return {texto:fr.join(' '),destaque:lg.replace(/[.,!?;:…]+$/,'')};}
    case 'co':return {rotulo:ws.slice(0,3).join(' '),texto:ws.slice(3,12).join(' '),pos:'dir'};
    case 'pb':{const m=tx.match(MO_NUM);const num=m&&/\d/.test(m[1])?m[1].replace(/\s+/g,''):'100%';
      const leg=m?tx.slice(m.index+m[0].length).replace(/^[\s,.:%-]+/,'').split(/\s+/).slice(0,6).join(' ').replace(/[.,!?;:]+$/,''):ws.slice(0,6).join(' ');return {numero:num,legenda:leg};}
    case 'vs':{const p=limpo.split(/\s+(?:mas|porém|enquanto|já)\s+|;|,/i).map(s=>s.trim()).filter(Boolean);const a=p[0]||limpo,b=p.slice(1).join(', ')||'';return {rotulo:'Antes',texto:a,rotulo2:'Depois',texto2:b};}
    case 'et':return {titulo:bn||'Etapas',itens:itens()};
    case 'qt':return {texto:limpo.length>170?limpo.slice(0,170).replace(/\s+\S*$/,'')+'…':limpo,nome:''};
    case 'ck':return {titulo:bn||'Checklist',itens:itens()};
    case 'al':return {titulo:'Atenção',texto:ws.slice(0,14).join(' ')};
    case 'qz':return {rotulo:'Você sabia?',texto:limpo.length>200?limpo.slice(0,200).replace(/\s+\S*$/,'')+'…':limpo};
    case 'tw':return {titulo:ws.slice(0,2).join(' '),texto:ws.slice(2).join(' ')};
  }return {};}

// ---------- falas ----------
function moFalas(){return items.filter(it=>it.type==='row'&&!it.cut&&it.start!=null&&it.el);}
function moPrimPalavra(it){if(!it.words||!it.words.length)return 0;const k=it.words.findIndex(w=>!w.cut);return k<0?0:k;}
function moTempoPalavra(it,wi){const w=it.words&&it.words[wi];return w?w.s:it.start;}
function moFalaDe(srcT){let best=null;for(const it of moFalas()){if(srcT>=it.start-0.01&&srcT<=it.end+0.01)return it;if(it.start<=srcT)best=it;}return best||moFalas()[0]||null;}

// ---------- sugestões automáticas (regras simples, não IA) ----------
function moCalcSugs(){const out=[],falas=moFalas();if(!falas.length)return out;
  const add=(tpl,it,wi,motivo)=>{const srcT=moTempoPalavra(it,wi),chave=tpl+':'+Math.round(srcT*100);
    if(moIgn.has(chave)||moList.some(m=>m.chave===chave||(m.tpl===tpl&&moFalaDe(m.srcT)===it)))return;
    out.push({chave,tpl,srcT,dur:MO_TPL[tpl].dur,campos:moCamposPadrao(tpl,it,wi),xf:moXfDe(tpl),motivo,sug:true,id:'s:'+chave});};
  const f0=falas[0];add('nc',f0,moPrimPalavra(f0),'primeira fala do vídeo');
  // começo de cada bloco (a partir do 2º): título do bloco
  let nb=0;items.forEach((x,i)=>{if(x.type!=='band')return;nb++;if(nb<2)return;
    for(let j=i+1;j<items.length&&items[j].type!=='band';j++){const it=items[j];if(falas.includes(it)){add('tt',it,moPrimPalavra(it),'começo do bloco “'+(x.name||'').trim()+'”');break;}}});
  // números falados
  let nn=0;for(const it of falas){if(nn>=4)break;if(!it.words)continue;const wi=it.words.findIndex(w=>!w.cut&&MO_NUM.test(w.t));if(wi>=0){add('nb',it,wi,'fala com número');nn++;}}
  // encerramento
  for(let k=falas.length-1;k>=Math.max(0,falas.length-3);k--){const it=falas[k];if(/obrigad|bons estudos|até a próxima|ate a proxima|tchau|até mais/i.test(textoMantido(it))){add('en',it,moPrimPalavra(it),'despedida no fim do vídeo');break;}}
  return out;}

// ---------- preview e miniaturas ----------
let moBg=null,moBgSrc=null;
function moFundo(c){const src=(typeof fontes!=='undefined'&&fontes[0]&&fontes[0].thumb)||null;
  if(src!==moBgSrc){moBgSrc=src;moBg=null;if(src){const im=new Image();im.onload=()=>{if(moBgSrc===src)moBg=im;};im.src=src;}}
  if(moBg){const s=Math.max(MO_W/moBg.width,MO_H/moBg.height);c.drawImage(moBg,(MO_W-moBg.width*s)/2,(MO_H-moBg.height*s)/2,moBg.width*s,moBg.height*s);return;}
  c.fillStyle='#8f9aa1';c.fillRect(0,0,MO_W,MO_H);c.fillStyle='#7f8a91';c.fillRect(0,820,MO_W,260);
  moCirc(c,1000,430,150,'#4b5359');c.fillStyle='#4b5359';c.beginPath();c.moveTo(600,1080);c.bezierCurveTo(620,770,800,640,1000,640);c.bezierCurveTo(1200,640,1380,770,1400,1080);c.fill();}
function moPintaThumbs(now){const g=$('moGrid');if(!g)return;
  g.querySelectorAll('canvas[data-k]').forEach((cv,i)=>{const k=cv.dataset.k,T=MO_TPL[k];const c=cv.getContext('2d');
    c.setTransform(cv.width/MO_W,0,0,cv.width/MO_W,0,0);moFundo(c);
    const t=((now/1000)+i*.37)%(T.dur+.8);moDesenha(c,{tpl:k,campos:T.demo,dur:T.dur},t);});}
function moCanvasPrev(){let cv=prev.querySelector('canvas.moov');if(!cv){cv=document.createElement('canvas');cv.className='moov';cv.setAttribute('aria-hidden','true');prev.appendChild(cv);}return cv;}
function moAchar(id){return moList.find(m=>m.id===id)||moSugs.find(s=>s.id===id)||null;}
function moPintaPrev(now){const cv=moCanvasPrev();
  const W=Math.max(320,Math.min(MO_W,Math.round((prev.clientWidth||640)*(devicePixelRatio||1))));if(cv.width!==W){cv.width=W;cv.height=Math.round(W*9/16);}
  const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.setTransform(W/MO_W,0,0,W/MO_W,0,0);
  const v=videoPrincipal(),tocando=!!(v&&(!v.paused||v.tocando));
  if(tocando){moPrevTpl=null;if(moGiz)moGizFechar();}
  moVis=[];
  // template escolhido embaixo: anima a entrada e fica parado no preview (dá para clicar e ajustar com o gizmo)
  if(moPrevTpl){const o=moObjTpl(moPrevTpl),tt=Math.min((now-moPrevT0)/1000,moTEstatico(o));
    moDesenha(c,o,tt);moVis.push({m:o,tipo:'tpl'});moGizPinta();return;}
  const sel=moAchar(moSel),lista=moList.slice();if(sel&&sel.sug)lista.push(sel);
  // rascunhos das falas marcadas (05/12): aparecem na hora, com o texto das palavras marcadas, antes da IA
  const rasc=[];moPeds.forEach((p,it)=>{const r=moRascunho(it,p);if(r)rasc.push(r);});
  // efeitos sonoros: tocam quando o motion (ou rascunho) entra durante o play
  if(typeof moSomPreview==='function'){if(v&&edDur){const xs=src2ed(v.currentTime);moSomPreview(tocando,xs,lista.map(m=>({m,s:src2ed(m.srcT),chave:m.id})).concat(rasc.map(r=>({m:r,s:src2ed(r.srcT),chave:'r:'+r.tpl+':'+r.srcT}))));}else moSomPreview(false,0,[]);}
  if(!v||!edDur){const f=rasc.find(r=>r.it===moPedFoco);if(f)moDesenha(c,f,moTEstatico(f));else if(sel){moDesenha(c,sel,moTEstatico(sel));moVis.push({m:sel,tipo:'mo'});}moGizPinta();return;}
  const x=src2ed(v.currentTime);
  for(const m of lista){const s=src2ed(m.srcT);if(x>=s&&x<s+m.dur){moDesenha(c,m,x-s);moVis.push({m,tipo:'mo'});}}
  for(const r of rasc){const s=src2ed(r.srcT);if(x>=s&&x<s+r.dur)moDesenha(c,r,x-s);}
  moGizPinta();
  // lane: realça o motion sob a agulha
  const ln=tl.querySelector('.molane');if(ln)ln.querySelectorAll('.mo').forEach(b=>{const m=moAchar(b.dataset.id);b.classList.toggle('on',!!m&&(m.id===moSel||(x>=src2ed(m.srcT)&&x<src2ed(m.srcT)+m.dur)));});}
function moLoop(now){if(modo!=='mo'){moRaf=0;return;}moRaf=requestAnimationFrame(moLoop);if(now-moUlt<30)return;moUlt=now;
  try{if(!moExportando)moPintaThumbs(now);moPintaPrev(now);}catch(e){console.error(e);}}
let moExportando=false;   // durante o export as miniaturas param (sobra processador para os quadros)
// ---------- gizmo: clicar no motion do preview abre a caixa para mover e redimensionar ----------
let moVis=[],moGiz=null,moGizArr=null;   // moGiz = {tipo:'tpl'|'mo', tpl|id}
function moObjTpl(k){const T=MO_TPL[k];return {tpl:k,campos:T.demo,dur:T.dur,xf:moXfTpl[k]};}
function moGizObj(){if(!moGiz)return null;
  if(moGiz.tipo==='tpl')return moPrevTpl===moGiz.tpl?moObjTpl(moGiz.tpl):null;
  const m=moList.find(x=>x.id===moGiz.id);return m&&moVis.some(v=>v.m===m)?m:null;}
function moGizFechar(){moGiz=null;moGizArr=null;const g=prev.querySelector('.mogiz');if(g)g.remove();}
function moGizEl(){let g=prev.querySelector('.mogiz');if(g)return g;
  g=document.createElement('div');g.className='mogiz';
  g.innerHTML='<div class="gbox" title="Arraste para mover"><div class="gtag"><span></span><button type="button" data-g="reset" title="Volta à posição e ao tamanho originais">Restaurar</button><button type="button" data-g="x" title="Fechar">✕</button></div>'
    +'<i class="gh nw"></i><i class="gh ne"></i><i class="gh sw"></i><i class="gh se"></i></div>';
  prev.appendChild(g);
  const box=g.querySelector('.gbox');
  box.addEventListener('pointerdown',e=>{if(e.button!==0)return;const bt=e.target.closest('button[data-g]');e.stopPropagation();e.preventDefault();moEngole=true;
    if(bt){if(bt.dataset.g==='x')moGizFechar();else moGizAplica(null);return;}
    const m=moGizObj();if(!m)return;const bx=moBoxTela(m),xf=moXfEf(m)||MO_XF0;
    const h=e.target.closest('.gh');let anc=null,canto=null;
    if(h){const c=h.classList;const dx=c.contains('nw')||c.contains('sw'),dy=c.contains('nw')||c.contains('ne');
      anc={x:dx?bx.x1:bx.x0,y:dy?bx.y1:bx.y0};canto={x:dx?bx.b.x1:bx.b.x0,y:dy?bx.b.y1:bx.b.y0};}
    moGizArr={px:e.clientX,py:e.clientY,x:xf.x||0,y:xf.y||0,s:xf.s||1,anc,canto,p0:moGizPt(e)};
    try{box.setPointerCapture(e.pointerId);}catch(x){}});
  box.addEventListener('pointermove',e=>{if(!moGizArr)return;const a=moGizArr,k=MO_W/(prev.clientWidth||1);
    if(!a.anc){moGizAplica({x:a.x+(e.clientX-a.px)*k,y:a.y+(e.clientY-a.py)*k,s:a.s});return;}
    const p=moGizPt(e),d0=Math.hypot(a.p0.x-a.anc.x,a.p0.y-a.anc.y)||1,d1=Math.hypot(p.x-a.anc.x,p.y-a.anc.y);
    const s=Math.min(3,Math.max(0.25,a.s*d1/d0));
    moGizAplica({x:a.anc.x-a.canto.x*s,y:a.anc.y-a.canto.y*s,s});});
  const fim=e=>{if(!moGizArr)return;moGizArr=null;if(moGiz&&moGiz.tipo==='tpl')moXfSalvar();};
  box.addEventListener('pointerup',fim);box.addEventListener('pointercancel',fim);
  return g;}
function moGizPt(e){const r=prev.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*MO_W,y:(e.clientY-r.top)/r.height*MO_H};}
// grava a posição/tamanho no dono: o template (padrão dos próximos) ou o motion
function moGizAplica(xf){if(!moGiz)return;const r=xf?{x:Math.round(xf.x),y:Math.round(xf.y),s:Math.round(xf.s*1000)/1000}:null;
  const nulo=!r;   // Restaurar: volta ao padrão do template (MO_ANC)
  if(moGiz.tipo==='tpl'){if(nulo)delete moXfTpl[moGiz.tpl];else moXfTpl[moGiz.tpl]=r;if(!xf)moXfSalvar();}
  else{const m=moList.find(x=>x.id===moGiz.id);if(m){if(nulo)delete m.xf;else m.xf=r;}}}
function moGizPinta(){if(!moGiz)return;const m=moGizObj();const g=moGizEl(),box=g.querySelector('.gbox');
  if(!m){box.style.display='none';return;}box.style.display='';
  const b=moBoxTela(m),pc=(v,t)=>(v/t*100)+'%';
  box.style.left=pc(b.x0,MO_W);box.style.top=pc(b.y0,MO_H);box.style.width=pc(b.x1-b.x0,MO_W);box.style.height=pc(b.y1-b.y0,MO_H);
  const tag=box.querySelector('.gtag');tag.style.top=b.y0<70?'calc(100% + 6px)':'';
  const ef=moXfEf(m)||MO_XF0;
  const nome=MO_TPL[m.tpl].n+(m.xf?' · ajustado':' · posição padrão')+' · '+Math.round((ef.s||1)*100)+'%';
  const sp=tag.querySelector('span');if(sp.textContent!==nome)sp.textContent=nome;}
// clique no preview: em cima de um motion abre o gizmo (e não dá play); fora dele fecha
function moAcerta(e){const p=moGizPt(e);for(let i=moVis.length-1;i>=0;i--){const v=moVis[i],b=moBoxTela(v.m);if(p.x>=b.x0&&p.x<=b.x1&&p.y>=b.y0&&p.y<=b.y1)return v;}return null;}
let moEngole=false;
function moPrevEventos(){if(prev.dataset.mogiz)return;prev.dataset.mogiz='1';
  prev.addEventListener('pointerdown',e=>{moEngole=false;if(modo!=='mo'||e.button!==0||e.target.closest('.mogiz .gbox,button,.prevbtns'))return;
    const v=moAcerta(e);
    if(v){moEngole=true;e.stopPropagation();e.preventDefault();
      if(v.tipo==='tpl')moGiz={tipo:'tpl',tpl:v.m.tpl};
      else{moGiz={tipo:'mo',id:v.m.id};if(v.m.sug){moGiz=null;return;}if(moSel!==v.m.id){moSel=v.m.id;moAtualiza();}
        // 05/12 (pedido do usuário): clicar no motion na tela também abre a caixa de edição dele no roteiro
        const ed=rot.querySelector('.medit');if(ed)ed.scrollIntoView({block:'nearest',behavior:'smooth'});}
      moGizPinta();}
    else if(moGiz){moEngole=true;e.stopPropagation();e.preventDefault();moGizFechar();}},true);
  ['click','dblclick','mouseup'].forEach(t=>prev.addEventListener(t,e=>{if(modo==='mo'&&moEngole){e.stopPropagation();e.preventDefault();if(t!=='mouseup')moEngole=false;}},true));
  prev.addEventListener('pointermove',e=>{if(modo!=='mo'||moGizArr)return;prev.classList.toggle('mo-hover',!!moAcerta(e));});}

// ---------- legenda no preview (05/12, pedido do usuário): switch "Legendas" acima do Tocar ----------
// Texto do próprio roteiro (palavras mantidas, com os tempos da transcrição), no padrão do YouTube: centralizada
// embaixo, branca em fundo preto 75%, blocos de até 2 linhas de ~42 caracteres. Só no preview (não vai para o XML).
let moLegOn=(()=>{try{return localStorage.getItem('ct-moleg')!=='0';}catch(e){return true;}})();
let moLegBl=[],moLegSig='';
const MO_LEG_LIN=42;
function moLegLinhas(ws){const t=ws.join(' ');if(t.length<=MO_LEG_LIN)return [t];
  // quebra em 2 linhas o mais equilibradas possível
  let best=null;for(let i=1;i<ws.length;i++){const a=ws.slice(0,i).join(' '),b=ws.slice(i).join(' ');const d=Math.max(a.length,b.length);if(!best||d<best.d)best={d,l:[a,b]};}
  return best.l;}
function moLegMontar(){const out=[];
  for(const it of moFalas()){if(!it.words)continue;let cur=[];
    const fecha=()=>{if(!cur.length)return;const ws=cur.map(w=>w.t);out.push({s:cur[0].s,e:cur[cur.length-1].e,l:moLegLinhas(ws)});cur=[];};
    for(const w of it.words){if(w.cut)continue;
      const len=cur.reduce((a,x)=>a+x.t.length+1,0)+w.t.length;
      if(cur.length&&len>MO_LEG_LIN*2)fecha();
      cur.push(w);
      const tl=cur.reduce((a,x)=>a+x.t.length+1,0);
      if(/[.?!…]$/.test(w.t)&&tl>24)fecha();}
    fecha();}
  out.sort((a,b)=>a.s-b.s);
  for(let i=0;i<out.length;i++){const nx=out[i+1];out[i].e=Math.min(nx?nx.s:Infinity,out[i].e+0.7);}
  return out;}
// vale da Validação em diante (05/12): laço próprio, roda em qualquer etapa e só desenha em val/ed/mo
const MO_LEG_MODOS=new Set(['val','ed','mo']);
function moPintaLeg(){let el=prev.querySelector('.prevleg');
  if(!moLegOn||!MO_LEG_MODOS.has(modo)||!ready){if(el)el.remove();return;}
  if(!el){el=document.createElement('div');el.className='prevleg';el.setAttribute('aria-live','off');prev.appendChild(el);}
  let sig=items.length+':';for(const it of items)if(it.words)for(const w of it.words)if(w.cut)sig+='x';
  if(sig!==moLegSig){moLegSig=sig;moLegBl=moLegMontar();}
  const v=videoPrincipal();const t=v?v.currentTime:-1;
  const b=moLegBl.find(x=>t>=x.s-0.05&&t<x.e);
  const html=b?b.l.map(x=>'<span>'+esc(x)+'</span>').join('<br>'):'';
  if(el.dataset.h!==html){el.dataset.h=html;el.innerHTML=html;}
  el.style.fontSize=Math.max(10,Math.round((prev.clientHeight||300)*MO_LEG.fonte))+'px';}
function moLegBotao(){const b=$('moLeg');if(b)b.setAttribute('aria-checked',moLegOn?'true':'false');}
{let ult=0;const laco=now=>{requestAnimationFrame(laco);if(now-ult<60)return;ult=now;try{moPintaLeg();}catch(e){}};requestAnimationFrame(laco);
  const lb=$('moLeg');if(lb)lb.onclick=()=>{moLegOn=!moLegOn;try{localStorage.setItem('ct-moleg',moLegOn?'1':'0');}catch(e){}moLegBotao();moPintaLeg();};
  moLegBotao();}

function pintaMotion(t,v){/* o desenho é feito no laço próprio da etapa (moLoop), que também cobre o vídeo pausado */}

// leva a agulha até um ponto do vídeo original (pausado)
function moIr(srcT,tocarDepois){let m=videoPrincipal();if(!m&&typeof prevDefault==='function'){try{prevDefault();}catch(e){}m=videoPrincipal();}if(!m)return;
  const ir=()=>{m.pause();try{rowMode=null;}catch(e){}m.currentTime=Math.max(0,srcT);if(tocarDepois)tocar();};
  if(m.readyState>=1)ir();else m.addEventListener('loadedmetadata',ir,{once:true});}

// ---------- montagem da etapa ----------
// ---------- categorias dos templates (05/12, pedido do usuário) ----------
// Lista na lateral esquerda, embaixo de "Motion": clicar numa categoria mostra só os templates dela na grade.
const MO_CATS=[
  ['nome','Nome e cargo',['nc']],
  ['titulo','Títulos',['tt','en']],
  ['frase','Frases',['let','hl','qt']],
  ['expl','Explicações',['cx','tw','qz']],
  ['lista','Listas e etapas',['ls','ck','et']],
  ['num','Números',['nb','pb','vs']],
  ['alerta','Alertas',['al','co']]];
let moCat=(()=>{try{const s=localStorage.getItem('ct-mocat');return MO_CATS.some(c=>c[0]===s)?s:'todos';}catch(e){return 'todos';}})();
function moCatDe(k){const c=MO_CATS.find(c=>c[2].includes(k));return c?c[1]:'Outros';}
// <option>s agrupados por categoria (selects de template do editor e do painel da fala)
function moOpcoesTpl(sel){return MO_CATS.map(([,n,ks])=>'<optgroup label="'+esc(n)+'">'+ks.filter(k=>MO_TPL[k]).map(k=>'<option value="'+k+'"'+(k===sel?' selected':'')+'>'+esc(MO_TPL[k].n)+'</option>').join('')+'</optgroup>').join('');}
function moCatsMontar(){const el=$('moCats');if(!el||el.dataset.ok)return;el.dataset.ok='1';
  el.innerHTML='<button type="button" data-cat="todos">Todos <small>'+Object.keys(MO_TPL).length+'</small></button>'
    +MO_CATS.map(([id,n,ks])=>'<button type="button" data-cat="'+id+'" title="'+esc(ks.map(k=>MO_TPL[k].n).join(', '))+'">'+esc(n)+' <small>'+ks.length+'</small></button>').join('');
  el.onclick=e=>{const b=e.target.closest('button[data-cat]');if(!b)return;moCat=b.dataset.cat;try{localStorage.setItem('ct-mocat',moCat);}catch(x){}moCatAplicar(true);};
  moCatAplicar(false);}
function moCatAplicar(rolar){const el=$('moCats'),g=$('moGrid');if(!el||!g)return;
  el.querySelectorAll('button').forEach(b=>{const on=b.dataset.cat===moCat;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
  const cat=MO_CATS.find(c=>c[0]===moCat),ks=cat?cat[2]:null;
  // na ordem da categoria
  const bts=[...g.querySelectorAll('.moth')];(ks?ks:Object.keys(MO_TPL)).forEach(k=>{const b=bts.find(x=>x.dataset.k===k);if(b)g.appendChild(b);});
  bts.forEach(b=>b.hidden=!!ks&&!ks.includes(b.dataset.k));
  const nm=$('moCatNome');if(nm)nm.textContent=cat?'· '+cat[1]:'';
  g.scrollLeft=0;
  if(rolar){const pn=g.closest('.motpl')||g;pn.scrollIntoView({block:'nearest',behavior:'smooth'});pn.classList.remove('mo-pisca');void pn.offsetWidth;pn.classList.add('mo-pisca');}}
function moMontar(){const g=$('moGrid'),es=$('moEstilos');if(!g||g.dataset.ok)return;g.dataset.ok='1';
  es.innerHTML=Object.entries(MO_EST).map(([k,e])=>'<button type="button" data-e="'+k+'" aria-pressed="'+(k===moEstilo)+'"'+(k===moEstilo?' class="on"':'')+'>'+e.n+'</button>').join('');
  es.onclick=e=>{const b=e.target.closest('button[data-e]');if(!b)return;moEstilo=b.dataset.e;try{localStorage.setItem('ct-moestilo',moEstilo);}catch(x){}
    es.querySelectorAll('button').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);});};
  g.innerHTML=Object.entries(MO_TPL).map(([k,T])=>'<button type="button" class="moth'+(k===moTpl?' on':'')+'" data-k="'+k+'" draggable="true" title="'+esc(T.n+' · '+T.uso)+'"><canvas data-k="'+k+'" width="320" height="180"></canvas><span><b>'+esc(T.n)+'</b><small>'+esc(T.uso)+'</small></span></button>').join('');
  g.onclick=e=>{const b=e.target.closest('.moth');if(!b)return;moTpl=b.dataset.k;g.querySelectorAll('.moth').forEach(x=>x.classList.toggle('on',x===b));
    const v=videoPrincipal();if(v&&!v.paused)v.pause();moGizFechar();moPrevTpl=moTpl;moPrevT0=performance.now();
    if(typeof moSomTocar==='function')moSomTocar('tpl',moObjTpl(moTpl),0);};
  const sb=$('moSom');if(sb&&typeof moSomBotao==='function'){moSomBotao();sb.onclick=()=>{moSomOn=!moSomOn;try{localStorage.setItem('ct-mosom',moSomOn?'1':'0');}catch(x){}if(!moSomOn)moSomParar();moSomBotao();};}
  g.addEventListener('dragstart',e=>{const b=e.target.closest('.moth');if(!b)return;e.dataTransfer.setData('text/x-motion',b.dataset.k);e.dataTransfer.effectAllowed='copy';});
  // 05/12 (pedido do usuário): no roteiro a pessoa SELECIONA o que vira motion — clicar no espaço vazio da fala marca a fala
  // inteira; clicar ou arrastar sobre as palavras marca só elas. Depois "Gerar motions com a IA" cria um motion por fala
  // marcada, com a duração exata das palavras (ou os segundos digitados).
  const linha=e=>{const row=e.target.closest('.row');const it=row&&items.find(x=>x.el===row);return it&&!it.cut&&it.words&&it.words.length?it:null;};
  let arr=null;   // arrasto em andamento: {it, liga}
  rot.addEventListener('mousedown',e=>{if(modo!=='mo'||e.button!==0)return;
    if(e.target.closest('button,input,select,textarea,label,.medit,.mped,.msug,.mtag'))return;
    const it=linha(e);if(!it)return;const w=e.target.closest('.tx .w');
    e.preventDefault();e.stopPropagation();
    if(w){const wi=+w.dataset.i;if(it.words[wi].cut)return;const p=moPedDe(it,true);arr={it,liga:!p.sel.has(wi)};moMarca(it,wi,arr.liga);}
    else if(e.target.closest('.ac')){const p=moPeds.get(it);if(p&&p.sel.size)moPeds.delete(it);else{const q=moPedDe(it,true);it.words.forEach((w,i)=>{if(!w.cut)q.sel.add(i);});}moAtualiza();if(moPeds.has(it))moVerRascunho(it);}},true);
  rot.addEventListener('mouseover',e=>{if(!arr||modo!=='mo')return;const w=e.target.closest('.tx .w');if(!w||linha(e)!==arr.it)return;moMarca(arr.it,+w.dataset.i,arr.liga);});
  document.addEventListener('mouseup',()=>{if(!arr)return;const it=arr.it,p=moPeds.get(it);if(p&&!p.sel.size)moPeds.delete(it);arr=null;moAtualiza();if(moPeds.has(it))moVerRascunho(it);});
  rot.addEventListener('click',e=>{if(modo!=='mo')return;if(e.target.closest('.tx .w'))e.stopPropagation();},true);
  // soltar um template numa fala fixa o template daquela fala (marca a fala inteira se nada estiver marcado nela)
  let alvo=null;const limpa=()=>{if(alvo)alvo.classList.remove('mo-alvo');alvo=null;};
  rot.addEventListener('dragover',e=>{if(modo!=='mo'||!e.dataTransfer.types.includes('text/x-motion'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';
    const r=e.target.closest('.row');if(r!==alvo){limpa();if(r&&!r.classList.contains('cut')){alvo=r;r.classList.add('mo-alvo');}}});
  rot.addEventListener('dragleave',e=>{if(!rot.contains(e.relatedTarget))limpa();});
  rot.addEventListener('drop',e=>{if(modo!=='mo')return;const k=e.dataTransfer.getData('text/x-motion');limpa();if(!MO_TPL[k])return;e.preventDefault();
    const it=linha(e);if(!it)return;const p=moPedDe(it,true);if(!p.sel.size)it.words.forEach((w,i)=>{if(!w.cut)p.sel.add(i);});p.tpl=k;moAtualiza();moVerRascunho(it);});
  const gb=$('moGerar');if(gb)gb.onclick=()=>moGerarIA();}
// ---------- seleção do que vira motion (um pedido por fala) ----------
const moPeds=new Map();   // fala (item) → {sel:Set de índices das palavras, dur:null|segundos, tpl:'auto'|template}
function moPedDe(it,criar){let p=moPeds.get(it);if(!p&&criar){p={sel:new Set(),dur:null,tpl:'auto'};moPeds.set(it,p);}return p;}
function moMarca(it,wi,liga){const p=moPedDe(it,true);if(!it.words[wi]||it.words[wi].cut)return;if(liga)p.sel.add(wi);else p.sel.delete(wi);
  const s=it.el&&it.el.querySelector('.w[data-i="'+wi+'"]');if(s)s.classList.toggle('wmo',liga);}
// palavras marcadas (mantidas), início/fim no vídeo original e duração exata no vídeo editado
function moPedInfo(it,p){const ix=[...p.sel].filter(i=>it.words[i]&&!it.words[i].cut).sort((a,b)=>a-b);if(!ix.length)return null;
  const s=it.words[ix[0]].s,e=it.words[ix[ix.length-1]].e;
  return {ix,s,e,durPal:Math.max(0.3,src2ed(e)-src2ed(s)),texto:ix.map(i=>it.words[i].t).join(' ').replace(/\s+([,.;:?!…])/g,'$1')};}
// ---------- rascunho na hora (05/12, pedido do usuário) ----------
// Ao marcar palavras, o motion já aparece no preview com o texto marcado (regras locais, sem API). "Gerar com a IA"
// depois refina o texto/template; "Criar agora" usa o rascunho como está.
let moPedFoco=null;   // fala marcada por último: o preview pausado mostra o rascunho dela
function moTplAuto(inf){const t=inf.texto,n=inf.ix.length;
  if(/\d\s*%|por\s*cento/i.test(t)&&n<=10)return 'pb';
  if(/\b(cuidado|aten[çc][ãa]o|perigo|nunca)\b/i.test(t)&&n<=16)return 'al';
  if(MO_NUM.test(t)&&n<=10)return 'nb';
  if((t.match(/[,;]/g)||[]).length>=2&&n>=6)return 'ls';
  return n<=2?'let':n<=8?'hl':'cx';}   // Lettering é de uma palavra (05/12 noite): frase curta vai para o Marca-texto
const moRascCache=new Map();
function moRascunho(it,p){const inf=moPedInfo(it,p);if(!inf)return null;const tpl=p.tpl!=='auto'?p.tpl:moTplAuto(inf);
  const k=tpl+'|'+inf.texto;let campos=moRascCache.get(k);if(!campos){campos=moCamposDeTexto(tpl,inf.texto,it);if(moRascCache.size>300)moRascCache.clear();moRascCache.set(k,campos);}
  return {tpl,campos,srcT:inf.s,dur:Math.round(moPedDur(it,p)*1000)/1000,xf:p.xf||moXfDe(tpl),it,rasc:true};}
// leva a agulha até o rascunho, já parado depois da entrada
function moVerRascunho(it){moPedFoco=it;const p=moPeds.get(it),r=p&&moRascunho(it,p);if(!r)return;moPrevTpl=null;moGizFechar();moIr(r.srcT+Math.min(moTEstatico(r),r.dur/2));}
function moCriarDoRascunho(it){const p=moPeds.get(it),r=p&&moRascunho(it,p);if(!r)return;
  const m={id:'m'+(++moSeq),tpl:r.tpl,campos:{...r.campos},srcT:r.srcT,dur:r.dur,xf:p.xf||moXfDe(r.tpl)};
  moList.push(m);moPeds.delete(it);if(moPedFoco===it)moPedFoco=null;moSel=m.id;moAtualiza();moIr(m.srcT+moTEstatico(m));}
function moPedDur(it,p){const inf=moPedInfo(it,p);return inf?(p.dur>0?p.dur:inf.durPal):0;}
function motionEntrar(ativo){
  if(!ativo){if(typeof moSomParar==='function')moSomParar();{const mc=$('moCats');if(mc)mc.hidden=true;}const cv=prev.querySelector('canvas.moov');if(cv)cv.remove();moPrevTpl=null;moGizFechar();prev.classList.remove('mo-hover');moLimparRoteiro();const ln=tl.querySelector('.molane');if(ln)ln.remove();return;}
  moMontar();moCatsMontar();moCatAplicar(false);{const mc=$('moCats');if(mc)mc.hidden=false;}moCanvasPrev();moPrevEventos();moLegBotao();moLegSig='';motionDecorar();pintaMotionLane();
  if(document.fonts&&document.fonts.load)Promise.all([document.fonts.load('600 40px Poppins'),document.fonts.load('400 40px Poppins'),document.fonts.load('500 40px Poppins'),document.fonts.load('700 40px Poppins')]).catch(()=>{});
  if(!moRaf)moRaf=requestAnimationFrame(moLoop);}

function moAdd(tpl,it,wi){const T=MO_TPL[tpl];if(!T)return;
  const m={id:'m'+(++moSeq),tpl,campos:moCamposPadrao(tpl,it,wi),srcT:moTempoPalavra(it,wi),dur:T.dur,xf:moXfDe(tpl)};
  moList.push(m);moSel=m.id;moPrevTpl=null;moAtualiza();moIr(m.srcT+moEnt(m)+.05);
  const ed=rot.querySelector('.medit input,.medit textarea');if(ed){ed.focus();ed.select&&ed.select();}}
function moAtualiza(){motionDecorar();pintaMotionLane();}

// ---------- roteiro: etiquetas, editor e sugestões ----------
function moLimparRoteiro(){rot.querySelectorAll('.mtag,.msug,.medit,.mped').forEach(x=>x.remove());rot.querySelectorAll('.w.wmo').forEach(x=>x.classList.remove('wmo'));rot.querySelectorAll('.row.mo-sel').forEach(x=>x.classList.remove('mo-sel'));}
// painel da fala marcada: o que foi selecionado, duração (exata das palavras ou em segundos) e template (IA escolhe ou fixo)
function moPainelPed(it,p){const inf=moPedInfo(it,p);if(!inf)return null;const d=document.createElement('div');d.className='mped mo-only';
  d.innerHTML='<div class="mpt">✦ Vai virar motion: <q>'+esc(inf.texto.length>140?inf.texto.slice(0,140)+'…':inf.texto)+'</q></div>'
    +'<div class="mpc"><label>Duração <input type="number" min="0.5" max="30" step="0.1" placeholder="'+moFmt(inf.durPal)+'" value="'+(p.dur>0?p.dur:'')+'"> s</label>'
    +'<span class="mpx">'+(p.dur>0?'digitada':'= tempo exato das palavras ('+moFmt(inf.durPal)+' s)')+'</span>'
    +'<label>Template <select><option value="auto">Automático (prévia: '+esc(MO_TPL[moTplAuto(inf)].n)+')</option>'+moOpcoesTpl(p.tpl)+'</select></label>'
    +'<button type="button" class="ver">▶ Ver</button><button type="button" class="ja" title="Cria o motion com o texto marcado, sem chamar a IA">✓ Criar agora</button><button type="button" class="rm">Desmarcar</button></div>';
  const inp=d.querySelector('input'),mpx=d.querySelector('.mpx');
  inp.oninput=()=>{const v=parseFloat(String(inp.value).replace(',','.'));p.dur=isFinite(v)&&v>0?Math.min(30,v):null;mpx.textContent=p.dur?'digitada':'= tempo exato das palavras ('+moFmt(inf.durPal)+' s)';pintaMotionLane();};
  d.querySelector('select').onchange=e=>{p.tpl=e.target.value;moVerRascunho(it);};
  d.querySelector('.ver').onclick=()=>moVerRascunho(it);
  d.querySelector('.ja').onclick=()=>moCriarDoRascunho(it);
  d.querySelector('.rm').onclick=()=>{moPeds.delete(it);if(moPedFoco===it)moPedFoco=null;moAtualiza();};
  ['mousedown','click','keydown'].forEach(ev=>d.addEventListener(ev,e=>e.stopPropagation()));
  return d;}
function motionDecorar(){
  moLimparRoteiro();if(modo!=='mo'){moStats();return;}
  // falas marcadas: palavras realçadas + painel
  [...moPeds.keys()].forEach(it=>{if(!items.includes(it)||it.cut)moPeds.delete(it);});
  moPeds.forEach((p,it)=>{if(!it.el)return;p.sel.forEach(i=>{const s=it.el.querySelector('.w[data-i="'+i+'"]');if(s)s.classList.add('wmo');});
    const pn=moPainelPed(it,p);if(pn){it.el.classList.add('mo-sel');it.el.querySelector('.ac').appendChild(pn);}});
  // 05/12 (pedido do usuário): sem sugestões no roteiro — elas vêm aplicadas quando a pessoa clica em Gerar com a IA
  moSugs=[];
  const porFala=new Map(),put=(it,x)=>{if(!it)return;if(!porFala.has(it))porFala.set(it,[]);porFala.get(it).push(x);};
  moList.forEach(m=>put(moFalaDe(m.srcT),m));moSugs.forEach(s=>put(moFalaDe(s.srcT),s));
  porFala.forEach((lst,it)=>{const ac=it.el.querySelector('.ac'),tx=ac&&ac.querySelector('.tx');if(!ac||!tx)return;
    let depois=tx;
    lst.filter(x=>!x.sug).sort((a,b)=>a.srcT-b.srcT).forEach(m=>{const b=document.createElement('button');b.type='button';b.className='mtag mo-only'+(m.id===moSel?' on':'');
      b.innerHTML='✦ '+esc(MO_TPL[m.tpl].n);b.title='Editar este motion';
      b.onclick=e=>{e.stopPropagation();moSel=moSel===m.id?null:m.id;moAtualiza();if(moSel)moIr(m.srcT+moEnt(m)+.05);};
      depois.after(b);depois=b;});
    lst.filter(x=>x.sug).forEach(s=>{const d=document.createElement('div');d.className='msug mo-only';
      d.innerHTML='<span>✦ Sugestão: <b>'+esc(MO_TPL[s.tpl].n)+'</b> · '+esc(s.motivo)+'</span><button type="button" class="si">Aceitar</button><button type="button" class="no">Ignorar</button><button type="button" class="no ver">Ver</button>';
      d.addEventListener('click',e=>e.stopPropagation());
      d.querySelector('.si').onclick=()=>{const m={id:'m'+(++moSeq),tpl:s.tpl,campos:s.campos,srcT:s.srcT,dur:s.dur,chave:s.chave,xf:s.xf};moList.push(m);moSel=m.id;moAtualiza();moIr(m.srcT+moEnt(m)+.05);};
      d.querySelector('.no:not(.ver)').onclick=()=>{moIgn.add(s.chave);if(moSel===s.id)moSel=null;moAtualiza();};
      d.querySelector('.ver').onclick=()=>{moSel=s.id;moPrevTpl=null;pintaMotionLane();moIr(s.srcT+moEnt(s)+.05);};
      ac.appendChild(d);});
    const sel=lst.find(x=>!x.sug&&x.id===moSel);if(sel)ac.appendChild(moEditor(sel));});
  moStats();}
function moStats(){const n=[...moPeds].filter(([it,p])=>moPedInfo(it,p)).length;
  const ch=(v,t)=>'<span'+(v?' class="tem"':'')+'><b>'+v+'</b>'+t+'</span>';
  const s=$('mostats');if(s)s.innerHTML=ch(moList.length,'motions')+ch(n,'marcados');
  // sem nada marcado o botão continua ativo: a IA lê o roteiro inteiro e já aplica os motions que sugerir
  const g=$('moGerar');if(g&&!g.dataset.ocupado){g.disabled=!moFalas().length;g.textContent='✦ Gerar motions com a IA'+(n?' ('+n+' marcado'+(n>1?'s':'')+')':'');
    g.title=n?'Cria os motions das falas marcadas':'A IA lê o roteiro inteiro, escolhe onde entram motions e já aplica';}}
const moFmt=x=>(Math.round(x*10)/10).toFixed(1).replace('.',',');
function moEditor(m){const T=MO_TPL[m.tpl],d=document.createElement('div');d.className='medit mo-only';
  const it=moFalaDe(m.srcT);
  d.innerHTML='<div class="eh"><span>'+esc(T.n)+'</span><span>entra em '+moFmt(src2ed(m.srcT))+' s do vídeo editado</span></div>'
    +T.campos.map(([k,lab,multi])=>'<label>'+esc(lab)+(multi?'<textarea rows="3" data-c="'+k+'"></textarea>':'<input type="text" data-c="'+k+'">')+'</label>').join('')
    +'<div class="two"><label>Duração (s)<input type="number" data-x="dur" min="0.5" max="30" step="0.1" value="'+(Math.round(m.dur*100)/100)+'"></label>'
    +'<label>Template<select data-x="tpl">'+moOpcoesTpl(m.tpl)+'</select></label>'
    +(T.pos?'<label>'+(m.tpl==='co'?'Texto do lado':'Posição')+'<select data-x="pos"><option value="esq">Esquerda</option><option value="dir"'+(m.campos.pos==='dir'?' selected':'')+'>Direita</option></select></label>':'')
    +'<label class="msom"><input type="checkbox" data-x="som"'+(m.som===false?'':' checked')+'> Efeito sonoro</label></div>'
    +'<div class="acts"><button type="button" data-a="-">◀ 0,5 s antes</button><button type="button" data-a="+">0,5 s depois ▶</button><button type="button" data-a="ver">▶ Ver no preview</button><button type="button" class="rm" data-a="rm">Remover</button><button type="button" data-a="ok">Concluir</button></div>';
  d.querySelectorAll('[data-c]').forEach(el=>{el.value=m.campos[el.dataset.c]||'';el.oninput=()=>{m.campos[el.dataset.c]=el.value;};});
  // Lettering: uma palavra só — não deixa digitar espaço e, ao colar várias, fica a palavra-chave
  if(m.tpl==='let'){const el=d.querySelector('[data-c="texto"]');if(el){el.placeholder='uma palavra';
    el.onkeydown=e=>{if(e.key===' ')e.preventDefault();};
    el.oninput=()=>{if(/\s/.test(el.value.trim()))el.value=moUmaPalavra(el.value);else el.value=el.value.replace(/\s/g,'');m.campos.texto=el.value;};}}
  d.querySelector('[data-x="dur"]').onchange=e=>{const v=parseFloat(String(e.target.value).replace(',','.'));m.dur=Math.min(30,Math.max(0.5,isFinite(v)?v:T.dur));e.target.value=m.dur;pintaMotionLane();};
  d.querySelector('[data-x="tpl"]').onchange=e=>{const k=e.target.value;if(!MO_TPL[k])return;m.tpl=k;
    const wi=it&&it.words?Math.max(0,it.words.findIndex(w=>w.s>=m.srcT-0.005)):0;m.campos=it?moCamposPadrao(k,it,wi):{...MO_TPL[k].demo};m.dur=MO_TPL[k].dur;m.chave=null;m.xf=moXfDe(k);moAtualiza();};
  const ps=d.querySelector('[data-x="pos"]');if(ps)ps.onchange=e=>{m.campos.pos=e.target.value;};
  d.querySelector('[data-x="som"]').onchange=e=>{if(e.target.checked)delete m.som;else m.som=false;};
  d.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='-'||a==='+'){m.srcT=Math.max(0,m.srcT+(a==='+'?.5:-.5));moAtualiza();moIr(m.srcT+moEnt(m)+.05);}
    else if(a==='ver'){moPrevTpl=null;moIr(Math.max(0,m.srcT-0.4),true);}
    else if(a==='rm'){moList=moList.filter(x=>x!==m);moSel=null;moAtualiza();}
    else if(a==='ok'){moSel=null;moAtualiza();}});
  d.addEventListener('mousedown',e=>e.stopPropagation());d.addEventListener('keydown',e=>e.stopPropagation());
  return d;}

// ---------- faixa dos motions na linha do tempo ----------
function pintaMotionLane(){const old=tl.querySelector('.molane');if(old)old.remove();if(modo!=='mo'||!edDur){moStats();return;}
  const ln=document.createElement('div');ln.className='molane';ln.setAttribute('aria-label','Motions na linha do tempo');
  const lst=moList.map(m=>m).concat(moSugs);
  lst.forEach(m=>{const s=src2ed(m.srcT),b=document.createElement('div');b.className='mo'+(m.sug?' sug':'')+(m.id===moSel?' on':'');b.dataset.id=m.id;
    b.style.left=(s/edDur*100)+'%';b.style.width=(Math.min(m.dur,edDur-s)/edDur*100)+'%';b.textContent=MO_TPL[m.tpl].n;b.title=MO_TPL[m.tpl].n+(m.sug?' (sugestão)':'')+' · '+moFmt(s)+' s';
    b.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();moSel=m.id;moPrevTpl=null;moAtualiza();moIr(m.srcT+moEnt(m)+.05);
      const it=moFalaDe(m.srcT);if(it&&it.el&&typeof seguirRoteiro==='function')seguirRoteiro(it.el);});
    // 05/12 (pedido do usuário): o motion selecionado ganha alças nas pontas — arrastar muda a duração (direita) ou o
    // começo mantendo o fim (esquerda), e o editor do roteiro acompanha
    if(!m.sug&&m.id===moSel){b.classList.add('alcas');['e','d'].forEach(lado=>{const h=document.createElement('i');h.className='mh '+lado;h.title=lado==='d'?'Arraste para mudar a duração':'Arraste para mudar o começo';
      h.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();moArrastaDur(e,m,b,ln,lado);});b.appendChild(h);});}
    ln.appendChild(b);});
  // falas marcadas (ainda sem motion): contorno tracejado com a duração que o motion vai ter
  moPeds.forEach((p,it)=>{const inf=moPedInfo(it,p);if(!inf)return;const s=src2ed(inf.s),d=moPedDur(it,p),b=document.createElement('div');
    b.className='mo ped';b.style.left=(s/edDur*100)+'%';b.style.width=(Math.min(d,edDur-s)/edDur*100)+'%';b.textContent='marcado';b.title='Marcado para motion · '+moFmt(d)+' s';
    b.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();moIr(inf.s);if(it.el&&typeof seguirRoteiro==='function')seguirRoteiro(it.el);});ln.appendChild(b);});
  tl.appendChild(ln);moStats();}

// arrasto das alças do motion na faixa (tempo do vídeo editado; o motion guarda o começo no tempo original)
function moArrastaDur(e0,m,b,ln,lado){const r=ln.getBoundingClientRect(),edT=x=>Math.max(0,Math.min(edDur,(x-r.left)/r.width*edDur));
  const s0=src2ed(m.srcT),fim0=s0+m.dur;b.classList.add('arrastando');
  const pinta=(s,d)=>{b.style.left=(s/edDur*100)+'%';b.style.width=(Math.min(d,edDur-s)/edDur*100)+'%';
    const inp=rot.querySelector('.medit [data-x="dur"]');if(inp)inp.value=Math.round(d*100)/100;
    b.title=MO_TPL[m.tpl].n+' · '+moFmt(d)+' s';const tx=b.firstChild;if(tx&&tx.nodeType===3)tx.textContent=MO_TPL[m.tpl].n+' · '+moFmt(d)+' s';};
  const mv=e=>{const t=edT(e.clientX);
    if(lado==='d'){m.dur=Math.round(Math.min(30,Math.max(0.5,t-s0))*100)/100;pinta(s0,m.dur);moIr(m.srcT+Math.max(0,m.dur-0.05));}
    else{const s=Math.min(fim0-0.5,Math.max(Math.max(0,fim0-30),t));m.srcT=ed2src(s);m.dur=Math.round((fim0-s)*100)/100;pinta(s,m.dur);moIr(m.srcT+0.02);}};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);b.classList.remove('arrastando');moAtualiza();};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);}

// ---------- export: renderiza cada motion em .mov com alfa e depois gera o XML ----------
function moChave(m){const x=moXfEf(m);return JSON.stringify([m.tpl,m.campos,m.dur,moEstilo].concat(x?[x]:[]));}
function moHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
function moNomeArq(m){return MO_TPL[m.tpl].n.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_')+'_'+moHash(moChave(m));}
function moBase(){return (fontes.length>1?'videoexported':(fontes.length?fontes[0].name:vid.name)).replace(/\.[^.]+$/,'');}
function moBarra(on,txt,p){const b=$('moBar');if(!b)return;b.hidden=!on;if(!on)return;$('moBarTxt').textContent=txt;$('moBarPct').textContent=Math.round(p*100)+'%';$('moBarFill').style.width=(p*100)+'%';}
async function moRender(m,base,prog){
  const nome=moNomeArq(m),ch=moChave(m);
  if(moCache.has(ch))return moCache.get(ch);
  // já renderizado numa sessão anterior (mesmo conteúdo → mesmo nome de arquivo)
  try{const j=await fetch('/motion/fechar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({base,nome,soConferir:true})}).then(r=>r.json());
    if(j.ok){const r={caminho:j.caminho,tamanho:j.tamanho,nome:nome+'.mov'};moCache.set(ch,r);return r;}}catch(e){}
  if(document.fonts&&document.fonts.load)await Promise.all([document.fonts.load('600 40px Poppins'),document.fonts.load('400 40px Poppins'),document.fonts.load('500 40px Poppins'),document.fonts.load('700 40px Poppins')]).catch(()=>{});
  // 05/12 tarde: cada quadro vai como pixels RGBA comprimidos em gzip (CompressionStream, ~0,1 s e ~35 KB) e o servidor
  // passa direto para o ffmpeg. O PNG do navegador (toBlob/convertToBlob) chegava a levar de 1 a 6 s por quadro.
  const gz=typeof CompressionStream!=='undefined',cv=document.createElement('canvas');cv.width=MO_W;cv.height=MO_H;const c=cv.getContext('2d',{willReadFrequently:true});
  const n=Math.max(1,Math.round(m.dur*MO_FPS)),id='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),q=gz?'&raw=1':'';
  for(let f=0;f<n;f++){const t=f/MO_FPS;let r;
    // quadros parados (entre a entrada e a saída) são cópias do anterior: o servidor só duplica o arquivo
    if(f>0&&moEstatico(m,t)&&moEstatico(m,(f-1)/MO_FPS))r=await fetch('/motion/quadro?id='+id+'&n='+f+'&copia=1'+q,{method:'POST'});
    else{c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,MO_W,MO_H);moDesenha(c,m,t);
      const blob=gz?await new Response(new Blob([c.getImageData(0,0,MO_W,MO_H).data]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
        :await new Promise(ok=>cv.toBlob(ok,'image/png'));
      r=await fetch('/motion/quadro?id='+id+'&n='+f+q,{method:'POST',body:blob});}
    if(!r.ok)throw new Error('o servidor recusou o quadro '+f);
    prog(f/n);}
  const j=await fetch('/motion/fechar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,base,nome})}).then(r=>r.json());
  if(!j.ok)throw new Error(j.erro||'ffmpeg falhou');
  const r={caminho:j.caminho,tamanho:j.tamanho,nome:nome+'.mov'};moCache.set(ch,r);return r;}
async function exportarComMotions(){
  const msg=t=>{$('expmsg').textContent=t;const mm=$('moMsg');if(mm)mm.textContent=t;};
  const lista=moList.slice().sort((a,b)=>a.srcT-b.srcT);
  if(!lista.length||!vid){exportar();return;}
  if(!location.protocol.startsWith('http')){msg('Para gerar os motions, abra a plataforma pelo abrir_plataforma.ps1 (o servidor local monta os vídeos).');return;}
  const bts=[$('exp'),$('moExp')].filter(Boolean);bts.forEach(b=>b.disabled=true);moExportando=true;
  // com o editor de um motion aberto no roteiro a codificação dos quadros ficava ~50× mais lenta (medido em 05/12):
  // fecha o editor durante o export e reabre no fim
  const selAnt=moSel;if(moSel){moSel=null;moAtualiza();}
  try{const base=moBase();let semSom=0;
    for(let i=0;i<lista.length;i++){const m=lista[i];const rot0='Gerando motion '+(i+1)+' de '+lista.length+' ('+MO_TPL[m.tpl].n+')…';
      moBarra(true,rot0,i/lista.length);m._arq=await moRender(m,base,p=>moBarra(true,rot0,(i+p)/lista.length));m._arq.chave=moChave(m);
      // efeito sonoro (WAV) do motion: se o servidor não aceitar, o motion vai sem som e o resto continua
      m._som=null;if(typeof moSomExport==='function'){try{m._som=await moSomExport(m,base);}catch(e){semSom++;console.error(e);}}}
    if(semSom)msg('Aviso: '+semSom+' efeito(s) sonoro(s) não foram gravados (reinicie o abrir_plataforma.ps1). Os motions seguem sem som.');
    moBarra(true,'Motions prontos. Gerando o XML…',1);exportar();
  }catch(e){msg('Não deu para gerar os motions: '+e.message);console.error(e);}
  finally{moExportando=false;if(selAnt&&moList.some(m=>m.id===selAnt)){moSel=selAnt;moAtualiza();}bts.forEach(b=>b.disabled=false);setTimeout(()=>moBarra(false),1500);}}
// ---------- "Gerar motions com a IA" (05/12): a Anthropic escolhe o template (se não foi fixado) e escreve os textos ----------
const MO_CAMPOS_IA=['titulo','texto','rotulo','numero','legenda','itens','nome','cargo','subtitulo','destaque','rotulo2','texto2'];
const MO_SCHEMA={type:'object',additionalProperties:false,required:['motions'],properties:{motions:{type:'array',items:{type:'object',additionalProperties:false,
  required:['pedido','template'].concat(MO_CAMPOS_IA),properties:Object.assign({pedido:{type:'integer'},template:{type:'string',enum:Object.keys(MO_TPL)}},
    Object.fromEntries(MO_CAMPOS_IA.map(k=>[k,{type:'string'}])))}}}};
const MO_SYS=`Você cria os textos dos motions (grafismos animados) de vídeos educacionais dos Cursos Técnicos do SENAI (CT).
Cada pedido traz a fala completa, as palavras que o editor selecionou (o motion entra enquanto essas palavras são ditas), o nome do bloco e, às vezes, um template já fixado pelo editor.
Templates (campos usados entre parênteses; deixe os outros campos como string vazia):
- let = Lettering (texto): UMA ÚNICA palavra, a palavra-chave das palavras selecionadas (ex.: "Segurança"). Nunca mais de uma palavra.
- cx = Caixa lateral (titulo, texto): título de 1 a 4 palavras e um texto curto (até 200 caracteres) que resume a explicação.
- tt = Título de bloco (rotulo, titulo): rótulo curto (ex.: "Parte 2" ou o tema do bloco) e título de até 6 palavras.
- nb = Número em destaque (numero, legenda): o número/medida/porcentagem citado (ex.: "85%", "3 etapas") e uma legenda de até 7 palavras.
- ls = Lista de tópicos (titulo, itens): título curto e de 2 a 5 itens curtos, um por linha (separados por \\n).
- nc = Nome e cargo (nome, cargo): só quando a pessoa se apresenta; use o nome e o cargo ditos.
- en = Encerramento (titulo, subtitulo): despedida curta (ex.: "Obrigado!" / "Bons estudos").
- hl = Marca-texto (texto, destaque): frase curta de até 8 palavras; "destaque" copia de 1 a 3 palavras seguidas da própria frase, a ideia principal.
- co = Callout (rotulo, texto): aponta uma peça, ferramenta ou detalhe que aparece na imagem; rótulo de 1 a 3 palavras (o nome da peça) e texto de até 8 palavras.
- pb = Barra de progresso (numero, legenda): porcentagem ou proporção (ex.: "75%") e legenda de até 6 palavras.
- vs = Comparação (rotulo, texto, rotulo2, texto2): dois lados (ex.: "Antes"/"Depois", "Errado"/"Certo", "Corrente contínua"/"Corrente alternada"), cada texto com até 10 palavras.
- et = Etapas (titulo, itens): procedimento em ordem; título curto e de 2 a 5 etapas curtas (até 4 palavras cada), uma por linha (separadas por \\n).
- qt = Citação (texto, nome): frase marcante dita ou citada (norma, autor, ditado), até 160 caracteres; nome = autor/fonte se for dito, senão vazio.
- ck = Checklist (titulo, itens): itens a conferir; título curto e de 2 a 5 itens curtos, um por linha (separados por \\n).
- al = Atenção (titulo, texto): alerta de segurança ou erro comum; título de 1 ou 2 palavras (ex.: "Atenção", "Cuidado", "Perigo") e texto de até 12 palavras.
- qz = Você sabia? (rotulo, texto): curiosidade ou dica; rótulo curto (ex.: "Você sabia?", "Dica") e texto de até 180 caracteres.
- tw = Máquina de escrever (titulo, texto): termo técnico (1 a 3 palavras) e a definição dele dita no vídeo, até 140 caracteres.
Regras: se o pedido tem template fixo, use exatamente esse template. Senão, escolha o que melhor representa as palavras selecionadas (palavra-chave isolada → let; frase curta → hl; explicação → cx; definição de um termo → tw; enumeração → ls ou ck; procedimento em ordem → et; número → nb; porcentagem → pb; comparação → vs; alerta → al; curiosidade → qz; citação → qt; peça mostrada na imagem → co; apresentação → nc; despedida → en; abertura de assunto → tt).
Use as palavras do próprio vídeo, sem inventar informação; corrija só maiúsculas, pontuação e vícios de fala ("né", "tipo", "então"). Português do Brasil. Responda um item por pedido, com o mesmo número.`;
function moCamposDeTexto(tpl,txt,it){const limpo=String(txt||'').trim().replace(/[.,!?;:…]+$/,''),{b,n}=moBandaDe(it),bn=(b&&b.name||'').trim();
  if(tpl==='let')return {texto:moUmaPalavra(limpo),pos:'esq'};
  if(tpl==='cx')return {titulo:bn||'Destaque',texto:txt};
  if(tpl==='ls'){const its=limpo.split(/,|;|\s+e\s+/).map(s=>s.trim()).filter(s=>s.length>2).slice(0,5);return {titulo:bn||'Tópicos',itens:(its.length?its:[limpo]).join('\n')};}
  if(tpl==='tt')return {rotulo:'Parte '+Math.max(1,n),titulo:limpo.split(/\s+/).slice(0,6).join(' ')};
  if(['hl','co','pb','vs','et','qt','ck','al','qz','tw'].includes(tpl))return moCamposNovos(tpl,txt,bn);
  const w=it.words?Math.max(0,it.words.findIndex(x=>!x.cut)):0;return moCamposPadrao(tpl,it,w);}
async function moGerarIA(){
  const gb=$('moGerar'),msg=t=>{const m=$('moGerMsg');if(m)m.textContent=t;};
  const peds=[...moPeds].map(([it,p],k)=>{const inf=moPedInfo(it,p);return inf?{k,it,p,inf}:null;}).filter(Boolean);
  if(!peds.length)return moGerarIAAuto();
  gb.dataset.ocupado='1';gb.disabled=true;gb.textContent='Gerando…';moBarra(true,'A IA está criando '+peds.length+' motion'+(peds.length>1?'s':'')+'…',0.15);
  let res=null,aviso='';
  const user=peds.map(({k,it,p,inf})=>{const {b}=moBandaDe(it);
    return 'Pedido '+k+(p.tpl!=='auto'?' · template fixo: '+p.tpl+' ('+MO_TPL[p.tpl].n+')':' · template: automático')+'\nBloco: '+((b&&b.name)||'—')
      +'\nFala completa: '+textoMantido(it)+'\nPalavras selecionadas: '+inf.texto+'\nDuração do motion: '+moFmt(moPedDur(it,p))+' s';}).join('\n\n');
  try{
    if(typeof keyVals==='undefined'||!keyVals.anthropic)throw new Error('sem a chave da Anthropic');
    const tick=setInterval(()=>{const f=$('moBarFill');if(f){const w=parseFloat(f.style.width)||15;if(w<90)moBarra(true,$('moBarTxt').textContent,(w+3)/100);}},700);
    try{res=await claudeJSON(MO_SYS,user,MO_SCHEMA,6000);}finally{clearInterval(tick);}
  }catch(e){aviso='IA indisponível ('+(e.message||e)+'): textos montados com as palavras selecionadas. ';}
  const lst=(res&&Array.isArray(res.motions))?res.motions:[];
  const novos=[];
  peds.forEach(({k,it,p,inf})=>{const r=lst.find(x=>x.pedido===k);
    let tpl=p.tpl!=='auto'?p.tpl:(r&&MO_TPL[r.template]?r.template:moTplAuto(inf));
    let campos;
    if(r){campos={};MO_TPL[tpl].campos.forEach(([c])=>{campos[c]=String(r[c]||'').trim();});if(MO_TPL[tpl].pos)campos.pos=tpl==='co'?'dir':'esq';
      if(MO_TPL[tpl].campos.every(([c])=>!campos[c]))campos=moCamposDeTexto(tpl,inf.texto,it);
      if(tpl==='let')campos.texto=moUmaPalavra(campos.texto);}
    else campos=moCamposDeTexto(tpl,inf.texto,it);
    const m={id:'m'+(++moSeq),tpl,campos,srcT:inf.s,dur:Math.round(moPedDur(it,p)*1000)/1000,ia:!!r,xf:moXfDe(tpl)};
    moList.push(m);novos.push(m);});
  moPeds.clear();moSel=novos.length===1?novos[0].id:null;
  delete gb.dataset.ocupado;moBarra(true,'Pronto',1);setTimeout(()=>moBarra(false),900);
  moAtualiza();
  msg(aviso+novos.length+' motion'+(novos.length>1?'s criados':' criado')+'. Clique na etiqueta ✦ da fala para revisar o texto e a duração; o Exportar XML gera os vídeos.');
  if(novos[0])moIr(novos[0].srcT+Math.min(moEnt(novos[0])+.05,novos[0].dur/2));}

// ---------- "Gerar motions com a IA" sem nada marcado (05/12, pedido do usuário) ----------
// A IA lê o roteiro inteiro, escolhe onde entram motions (o que antes eram as sugestões por regras) e eles já entram
// aplicados. Cada motion dura o tempo do trecho citado, com um mínimo de leitura por template. Sem chave ou com erro,
// aplica as sugestões por regras (moCalcSugs).
const MO_DUR_MIN={let:2.5,cx:5,tt:3,nb:3.5,ls:5,nc:4,en:3,hl:3,co:3.5,pb:3.5,vs:5,et:5,qt:5,ck:5,al:3.5,qz:5,tw:4.5};
const MO_SCHEMA_AUTO={type:'object',additionalProperties:false,required:['motions'],properties:{motions:{type:'array',items:{type:'object',additionalProperties:false,
  required:['fala','trecho','template'].concat(MO_CAMPOS_IA),properties:Object.assign({fala:{type:'integer'},trecho:{type:'string'},template:{type:'string',enum:Object.keys(MO_TPL)}},
    Object.fromEntries(MO_CAMPOS_IA.map(k=>[k,{type:'string'}])))}}}};
const MO_SYS_AUTO=MO_SYS.split('\nRegras:')[0].replace('Cada pedido traz a fala completa, as palavras que o editor selecionou (o motion entra enquanto essas palavras são ditas), o nome do bloco e, às vezes, um template já fixado pelo editor.',
  'Você recebe o roteiro inteiro do vídeo já editado, em falas numeradas com o tempo (em segundos do vídeo editado) e o bloco. Escolha os momentos que merecem motion e escreva os textos.')+`
Onde colocar (com moderação; o vídeo precisa respirar):
- nc na primeira fala só se a pessoa disser o nome; tt no começo de cada bloco a partir do 2º; nb quando um número ou medida importante é dito (pb se for porcentagem); ls ou ck quando a fala enumera itens (et se for um procedimento em ordem); vs quando compara duas coisas; al para alertas de segurança; tw quando um termo técnico é definido; qz para uma curiosidade; qt para uma frase de norma/autor; co quando a fala aponta uma peça que aparece na imagem; cx para uma explicação que vale resumir; let para uma palavra-chave (uma palavra só); hl para uma frase forte; en na despedida final.
- Varie os templates ao longo do vídeo (não repita o mesmo template em sequência quando outro servir).
- Em média um motion a cada 15 a 25 segundos; nunca dois na mesma fala; deixe pelo menos 4 segundos entre um e outro.
- "fala" é o número da fala. "trecho" copia EXATAMENTE as palavras da fala durante as quais o motion fica na tela (contínuas, sem mudar nenhuma palavra); para cx e ls pegue a frase inteira que explica/enumera.
- Não use as falas listadas como "já têm motion".
Use as palavras do próprio vídeo, sem inventar informação; corrija só maiúsculas, pontuação e vícios de fala ("né", "tipo", "então"). Português do Brasil.`;
const moNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9%]+/g,'');
// acha o trecho (palavras contínuas) dentro da fala; sem achar, usa a fala inteira
function moAcharTrecho(it,trecho){const ix=it.words.map((w,i)=>w.cut?-1:i).filter(i=>i>=0);const alvo=String(trecho||'').split(/\s+/).map(moNorm).filter(Boolean);
  if(alvo.length){for(let a=0;a<ix.length;a++){let k=0;while(k<alvo.length&&a+k<ix.length&&moNorm(it.words[ix[a+k]].t)===alvo[k])k++;
      if(k===alvo.length||(k>=Math.min(3,alvo.length)&&k>=alvo.length*0.6))return ix.slice(a,a+Math.max(k,1));}}
  return ix;}
async function moGerarIAAuto(){
  const gb=$('moGerar'),msg=t=>{const m=$('moGerMsg');if(m)m.textContent=t;};
  const falas=moFalas().filter(it=>it.words&&it.words.some(w=>!w.cut));if(!falas.length)return;
  const ocupadas=new Set(moList.map(m=>moFalaDe(m.srcT)));
  gb.dataset.ocupado='1';gb.disabled=true;gb.textContent='Gerando…';moBarra(true,'A IA está lendo o roteiro e escolhendo os motions…',0.1);
  let res=null,aviso='';
  const user='Roteiro ('+moFmt(edDur)+' s no total):\n'+falas.map((it,i)=>{const {b}=moBandaDe(it);return 'Fala '+i+' · '+moFmt(src2ed(it.start))+' s · bloco "'+((b&&b.name)||'—')+'"'+(ocupadas.has(it)?' · já tem motion':'')+'\n'+textoMantido(it);}).join('\n\n');
  try{
    if(typeof keyVals==='undefined'||!keyVals.anthropic)throw new Error('sem a chave da Anthropic');
    const tick=setInterval(()=>{const f=$('moBarFill');if(f){const w=parseFloat(f.style.width)||10;if(w<90)moBarra(true,$('moBarTxt').textContent,(w+2)/100);}},800);
    try{res=await claudeJSON(MO_SYS_AUTO,user,MO_SCHEMA_AUTO,8000);}finally{clearInterval(tick);}
  }catch(e){aviso='IA indisponível ('+(e.message||e)+'): motions sugeridos por regras. ';}
  let props=[];
  if(res&&Array.isArray(res.motions)){
    res.motions.forEach(r=>{const it=falas[r.fala];if(!it||ocupadas.has(it)||!MO_TPL[r.template])return;
      const ix=moAcharTrecho(it,r.trecho);if(!ix.length)return;const tpl=r.template;
      const campos={};MO_TPL[tpl].campos.forEach(([c])=>{campos[c]=String(r[c]||'').trim();});if(MO_TPL[tpl].pos)campos.pos=tpl==='co'?'dir':'esq';
      if(tpl==='let')campos.texto=moUmaPalavra(campos.texto);
      const s=it.words[ix[0]].s,e=it.words[ix[ix.length-1]].e;
      props.push({tpl,campos:MO_TPL[tpl].campos.every(([c])=>!campos[c])?moCamposDeTexto(tpl,ix.map(i=>it.words[i].t).join(' '),it):campos,srcT:s,durPal:src2ed(e)-src2ed(s),ia:true});
      ocupadas.add(it);});}
  else props=moCalcSugs().map(s=>({tpl:s.tpl,campos:s.campos,srcT:s.srcT,durPal:0,chave:s.chave}));
  // duração: o tempo do trecho, com o mínimo de leitura do template, sem invadir o próximo motion
  props.sort((a,b)=>a.srcT-b.srcT);
  const todos=moList.map(m=>src2ed(m.srcT)).concat(props.map(p=>src2ed(p.srcT))).sort((a,b)=>a-b);
  const novos=props.map(p=>{const s=src2ed(p.srcT),prox=todos.find(x=>x>s+0.01);let d=Math.max(p.durPal,MO_DUR_MIN[p.tpl]||3);
    if(prox!=null)d=Math.min(d,Math.max(1.5,prox-s-0.3));d=Math.min(d,edDur-s,30);
    const m={id:'m'+(++moSeq),tpl:p.tpl,campos:p.campos,srcT:p.srcT,dur:Math.round(d*100)/100,ia:!!p.ia,xf:moXfDe(p.tpl)};if(p.chave)m.chave=p.chave;moList.push(m);return m;});
  delete gb.dataset.ocupado;moBarra(true,'Pronto',1);setTimeout(()=>moBarra(false),900);
  moSel=null;moAtualiza();
  msg(aviso+(novos.length?novos.length+' motion'+(novos.length>1?'s aplicados':' aplicado')+' no vídeo. Clique num motion (na faixa, na tela ou na etiqueta ✦ da fala) para revisar.':'Nenhum motion novo sugerido.'));
  if(novos[0])moIr(novos[0].srcT+moTEstatico(novos[0]));}

// entra no plano do XML (exportar() no index.html): cada motion como um vídeo na V3, sem dissolve, escala 100
function motionsParaPlano(OFF){
  return moList.filter(m=>m._arq&&m._arq.chave===moChave(m)).sort((a,b)=>a.srcT-b.srcT).map(m=>{
    const ini=r3(OFF+src2ed(m.srcT)),fr=Math.max(1,Math.round(m.dur*MO_FPS)),du=r3(fr/MO_FPS);
    const o={nome:m._arq.nome,tamanho:m._arq.tamanho,caminho:m._arq.caminho,largura:MO_W,altura:MO_H,inicio:ini,fim:r3(Math.min(ini+du,OFF+edDur)),duracao:du,fps:29.97,
      nota:MO_TPL[m.tpl].n+' · '+Object.entries(m.campos).filter(([k])=>k!=='pos').map(([,v])=>String(v).replace(/\n/g,' / ')).join(' — ').slice(0,90)};
    // efeito sonoro: WAV estéreo que o gerador põe numa faixa de áudio própria, no mesmo início do motion
    if(m._som&&m.som!==false&&(typeof moSomOn==='undefined'||moSomOn))o.som=m._som;
    return o;});}
````

---

## 3. motion_som.js

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\prototipo\motion_som.js`
- Linhas: 130
- Efeitos sonoros dos motions (Web Audio): preview e WAV do export.

````javascript
// ===== Efeitos sonoros dos motions (05/12/2026, pedido do usuário) =====
// Sintetizados com Web Audio (sem arquivos de som nem licença): os mesmos geradores tocam no preview (AudioContext) e
// são gravados num WAV (OfflineAudioContext) no export; o WAV entra no XML numa faixa de áudio estéreo própria, no
// início do motion. Kit seguindo o que os editores usam em motion graphics: whoosh/swish no movimento (um pouco antes
// da mudança), pop/hit no "contato", tick/clique em ênfases pequenas, ding/brilho para fechar — com moderação.
// Usa os globais de motion.js (MO_TPL, MO_SAI, moItens, moTwT, moHl, moQt, moWrap, moMed, moEnt, moNomeArq, moChave...).

const MO_SR=48000,MO_SOM_VER=1;
let moSomOn=(()=>{try{return localStorage.getItem('ct-mosom')!=='0';}catch(e){return true;}})();

// ---------- geradores (cada um: ctx, saída, instante, volume, opções) ----------
function moRuido(ctx){if(ctx._moRu)return ctx._moRu;const n=ctx.sampleRate*2,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);
  let s=22222;for(let i=0;i<n;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;d[i]=s/2147483648-1;}ctx._moRu=b;return b;}
function moFonteRuido(ctx,t,dur,off){const s=ctx.createBufferSource();s.buffer=moRuido(ctx);s.start(t,off||0,dur);return s;}
function moEnvelope(ctx,t,ataque,pico,queda){const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(0.0002,pico),t+ataque);g.gain.exponentialRampToValueAtTime(0.0001,t+ataque+queda);return g;}
function moPan(ctx,a,b,t,d){const p=ctx.createStereoPanner();p.pan.setValueAtTime(a,t);if(b!=null&&b!==a)p.pan.linearRampToValueAtTime(b,t+d);return p;}
function moOsc(ctx,tipo,f0,f1,t,d){const o=ctx.createOscillator();o.type=tipo;o.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t+d);o.start(t);o.stop(t+d+.05);return o;}
const MO_SONS_GER={
  // ar passando: ruído num filtro passa-faixa que sobe e desce, atravessando da esquerda para a direita
  whoosh(ctx,out,t,v,o){const d=o.dur||.45,f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=1.1;
    f.frequency.setValueAtTime(350,t);f.frequency.exponentialRampToValueAtTime(o.alto?3800:2400,t+d*.62);f.frequency.exponentialRampToValueAtTime(800,t+d);
    const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+d*.6);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    moFonteRuido(ctx,t,d+.05,o.off||.3).connect(f).connect(g).connect(moPan(ctx,o.pan0!=null?o.pan0:-.55,o.pan1!=null?o.pan1:.55,t,d)).connect(out);},
  // whoosh curto e agudo
  swish(ctx,out,t,v,o){const d=o.dur||.2,f=ctx.createBiquadFilter();f.type='highpass';f.frequency.setValueAtTime(1500,t);f.frequency.exponentialRampToValueAtTime(4200,t+d);
    const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+d*.4);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    moFonteRuido(ctx,t,d+.05,o.off||.9).connect(f).connect(g).connect(moPan(ctx,o.pan0||0,o.pan1!=null?o.pan1:o.pan0||0,t,d)).connect(out);},
  // bolha estourando: senoide que cai rápido de tom + clique
  pop(ctx,out,t,v,o){const k=o.tom||1,g=moEnvelope(ctx,t,.004,v,.13);moOsc(ctx,'sine',760*k,230*k,t,.1).connect(g).connect(moPan(ctx,o.pan0||0,null,t,0)).connect(out);
    const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=3200;f.Q.value=2;moFonteRuido(ctx,t,.02,.5).connect(f).connect(moEnvelope(ctx,t,.002,v*.35,.015)).connect(out);},
  // tique curtinho
  tick(ctx,out,t,v,o){const k=o.tom||1;moOsc(ctx,'triangle',2300*k,1900*k,t,.04).connect(moEnvelope(ctx,t,.002,v,.045)).connect(moPan(ctx,o.pan0||0,null,t,0)).connect(out);},
  // tecla de máquina de escrever: estalo de ruído + batida grave; o.var muda um pouco o timbre de cada tecla
  tecla(ctx,out,t,v,o){const x=o.var||0,f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=1700+((x*7919)%9)*120;f.Q.value=2.5;
    moFonteRuido(ctx,t,.04,(x%17)*.05).connect(f).connect(moEnvelope(ctx,t,.001,v,.035)).connect(out);
    moOsc(ctx,'sine',190,90,t,.05).connect(moEnvelope(ctx,t,.002,v*.55,.05)).connect(out);},
  // sino: parciais inarmônicas com quedas diferentes
  ding(ctx,out,t,v,o){const b=1568*(o.tom||1);[[1,1,1.2],[2.76,.32,.55],[5.4,.12,.28]].forEach(([r,a,q])=>{moOsc(ctx,'sine',b*r,0,t,q+.1).connect(moEnvelope(ctx,t,.004,v*a,q)).connect(out);});},
  // brilho: arpejo rápido de sininhos agudos
  brilho(ctx,out,t,v,o){[1046.5,1318.5,1568,2093].forEach((fr,i)=>{const ti=t+i*.06;moOsc(ctx,'sine',fr*(o.tom||1),0,ti,.6).connect(moEnvelope(ctx,ti,.004,v*.5,.5)).connect(moPan(ctx,i%2?.35:-.35,null,ti,0)).connect(out);});},
  // impacto grave (batida) com um pouco de ruído
  hit(ctx,out,t,v,o){moOsc(ctx,'sine',150,42,t,.3).connect(moEnvelope(ctx,t,.003,v,.42)).connect(out);
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=600;moFonteRuido(ctx,t,.14,1.1).connect(f).connect(moEnvelope(ctx,t,.002,v*.55,.12)).connect(out);},
  // bipe de alerta
  bipe(ctx,out,t,v,o){const d=o.dur||.12,g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.006);g.gain.setValueAtTime(v,t+d-.02);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=3000;moOsc(ctx,'square',(o.tom||1)*880,0,t,d).connect(f).connect(g).connect(out);},
  // subida (barra enchendo): tom que sobe com um sopro por baixo
  sobe(ctx,out,t,v,o){const d=o.dur||1,g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v*.6,t+.08);g.gain.linearRampToValueAtTime(v,t+d-.06);g.gain.exponentialRampToValueAtTime(0.0001,t+d+.05);
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1800;moOsc(ctx,'triangle',300,820,t,d).connect(f).connect(g).connect(out);
    const fb=ctx.createBiquadFilter();fb.type='bandpass';fb.Q.value=1.5;fb.frequency.setValueAtTime(500,t);fb.frequency.exponentialRampToValueAtTime(2500,t+d);
    moFonteRuido(ctx,t,d+.05,1.3).connect(fb).connect(moEnvelope(ctx,t,d*.8,v*.35,.2)).connect(out);},
  // "check": dois pops subindo
  check(ctx,out,t,v,o){const k=o.tom||1;MO_SONS_GER.pop(ctx,out,t,v*.8,{tom:1.15*k});MO_SONS_GER.pop(ctx,out,t+.07,v,{tom:1.6*k});},
  // caneta marca-texto riscando
  marcador(ctx,out,t,v,o){const d=o.dur||.34,f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1100,t);f.frequency.linearRampToValueAtTime(1700,t+d);f.Q.value=.9;
    const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.03);g.gain.setValueAtTime(v*.85,t+d-.05);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    moFonteRuido(ctx,t,d+.05,.7).connect(f).connect(g).connect(moPan(ctx,-.3,.3,t,d)).connect(out);}
};

// ---------- trilha de cada template: [instante (s), som, volume, opções] ----------
const MO_SONS={
  let:f=>[[.1,'whoosh',.42],[.45,'pop',.22]],
  cx:f=>[[0,'whoosh',.45,{dur:.55,pan0:.6,pan1:-.2}],[.5,'tick',.18]],
  tt:f=>[[0,'whoosh',.42],[.3,'hit',.4]],
  nb:f=>{const e=[[0,'whoosh',.35,{pan0:.6,pan1:0}]];for(let x=.25;x<1.0;x+=.075)e.push([x,'tick',.11,{tom:1+(x-.25)*.3}]);e.push([1.05,'ding',.32]);return e;},
  ls:f=>[[0,'whoosh',.38,{pan0:-.6,pan1:.1}]].concat(moItens(f,6).map((s,k)=>[.45+k*.18,'pop',.28,{tom:1+k*.08}])),
  nc:f=>[[0,'pop',.3],[.18,'whoosh',.38]],
  en:f=>[[0,'whoosh',.3,{dur:.7}],[.4,'brilho',.35]],
  hl:f=>{const L=moHl(moMed,f);return [[0,'swish',.18]].concat(L.pal.slice(0,14).map((p,i)=>[.2+i*.09,'tick',.07,{tom:.9+(i%3)*.08}])).concat(L.faixas.length?[[L.tH,'marcador',.4]]:[]);},
  co:f=>[[.02,'pop',.38],[.22,'swish',.22,{pan0:f.pos==='esq'?.2:-.2,pan1:f.pos==='esq'?-.5:.5}],[.6,'tick',.2]],
  pb:f=>[[0,'whoosh',.32,{pan0:.3,pan1:-.1}],[.4,'sobe',.22,{dur:1.15}],[1.55,'ding',.3]],
  vs:f=>[[0,'whoosh',.38,{pan0:-.9,pan1:-.2}],[.15,'whoosh',.38,{pan0:.9,pan1:.2,off:.8}],[.58,'hit',.42]],
  et:f=>[[0,'whoosh',.3]].concat(moItens(f,5).map((s,k)=>[.42+k*.32,'pop',.32,{tom:1+k*.12}])),
  qt:f=>[[0,'whoosh',.32,{dur:.55,pan0:-.6,pan1:.2}],[.42,'brilho',.28]],
  ck:f=>[[0,'whoosh',.32,{pan0:.6,pan1:0}]].concat(moItens(f,5).map((s,k)=>[.77+k*.38,'check',.3,{tom:1+k*.06}])),
  al:f=>[[.02,'hit',.45],[.32,'bipe',.2],[.52,'bipe',.2]],
  qz:f=>[[.02,'pop',.42,{tom:.8}],[.55,'ding',.3,{tom:1.26}]],
  tw:f=>{const T=moTwT(f),e=[[0,'swish',.15]];for(let i=0;i<T.s.length;i++)if(T.s[i]!==' ')e.push([T.ini+i*T.pc,'tecla',.3,{var:i}]);e.push([T.fim+.05,'ding',.2,{tom:1.5}]);return e;}
};
function moSomEventos(m){const g=MO_SONS[m.tpl];if(!g)return [];let e;try{e=g(m.campos||{},m.dur)||[];}catch(x){console.error(x);return [];}
  return e.filter(x=>x[0]<m.dur-.05&&MO_SONS_GER[x[1]]);}
function moSomAgendar(ctx,out,evs,t0,desde){evs.forEach(([t,tipo,v,o])=>{if(t<desde-.03)return;try{MO_SONS_GER[tipo](ctx,out,t0+Math.max(0,t-desde),v,o||{});}catch(x){console.error(x);}});}

// ---------- preview: toca quando o motion entra durante o play, ou ao clicar num template ----------
let moAc=null,moAcSaida=null;
function moAudio(){if(!moAc){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;moAc=new AC();moAcSaida=moAc.createGain();moAcSaida.gain.value=.9;moAcSaida.connect(moAc.destination);}
  if(moAc.state==='suspended')moAc.resume().catch(()=>{});return moAc;}
const moSomVivos=new Map();   // chave → {g, fim}
function moSomParar(chave){const tira=k=>{const x=moSomVivos.get(k);if(x){try{x.g.disconnect();}catch(e){}moSomVivos.delete(k);}};
  if(chave==null)[...moSomVivos.keys()].forEach(tira);else tira(chave);}
function moSomTocar(chave,m,desde){if(!moSomOn||m.som===false)return;const ctx=moAudio();if(!ctx)return;moSomParar(chave);
  const evs=moSomEventos(m);if(!evs.length)return;const g=ctx.createGain();g.connect(moAcSaida);
  moSomAgendar(ctx,g,evs,ctx.currentTime+.02,desde||0);moSomVivos.set(chave,{g,fim:ctx.currentTime+Math.max(...evs.map(e=>e[0]))+2});}
let moSomAnt=new Set(),moSomX=null,moSomT=0;
// chamado a cada quadro do preview: objs = [{m, s (início no vídeo editado), chave}]
function moSomPreview(tocando,x,objs){
  if(moAc)moSomVivos.forEach((v,k)=>{if(k!=='tpl'&&moAc.currentTime>v.fim)moSomParar(k);});
  if(!tocando||!moSomOn){if(moSomX!=null){moSomX=null;moSomAnt=new Set();[...moSomVivos.keys()].filter(k=>k!=='tpl').forEach(moSomParar);}return;}
  const agora=performance.now()/1000;
  // pulo da agulha durante o play: corta o que estava tocando
  if(moSomX!=null&&Math.abs(x-(moSomX+(agora-moSomT)))>.35){[...moSomVivos.keys()].filter(k=>k!=='tpl').forEach(moSomParar);moSomAnt=new Set();}
  moSomX=x;moSomT=agora;const at=new Set();
  for(const o of objs){if(x>=o.s&&x<o.s+o.m.dur){at.add(o.chave);if(!moSomAnt.has(o.chave))moSomTocar(o.chave,o.m,x-o.s);}}
  moSomAnt=at;}

// ---------- export: WAV estéreo 48 kHz de cada motion ----------
const MO_SOM_GANHO=.55;   // pico típico perto de −12 dBFS; nunca passa de −3 dBFS
function moWav(buf){const n=buf.length,ch=2,dv=new DataView(new ArrayBuffer(44+n*ch*2));let p=0;const s=x=>{for(let i=0;i<x.length;i++)dv.setUint8(p++,x.charCodeAt(i));},u32=x=>{dv.setUint32(p,x,true);p+=4;},u16=x=>{dv.setUint16(p,x,true);p+=2;};
  s('RIFF');u32(36+n*ch*2);s('WAVE');s('fmt ');u32(16);u16(1);u16(ch);u32(buf.sampleRate);u32(buf.sampleRate*ch*2);u16(ch*2);u16(16);s('data');u32(n*ch*2);
  const L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L;
  for(let i=0;i<n;i++){for(const d of [L,R]){const v=Math.max(-1,Math.min(1,d[i]));dv.setInt16(p,v<0?v*32768:v*32767,true);p+=2;}}
  return new Blob([dv],{type:'audio/wav'});}
async function moSomWav(m){const evs=moSomEventos(m);if(!evs.length)return null;
  const fim=Math.max(...evs.map(e=>e[0]))+1.6,n=Math.ceil(fim*MO_SR),ctx=new OfflineAudioContext(2,n,MO_SR);
  const g=ctx.createGain();g.gain.value=MO_SOM_GANHO;g.connect(ctx.destination);moSomAgendar(ctx,g,evs,0,0);
  const buf=await ctx.startRendering();let pk=0;
  for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>pk)pk=a;}}
  if(pk>.7)for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c),k=.7/pk;for(let i=0;i<d.length;i++)d[i]*=k;}
  return {blob:moWav(buf),duracao:n/MO_SR};}
// grava o WAV ao lado do .mov (Documentos\Plataforma Decupagem\Motion\<vídeo>\) e devolve o caminho para o XML
async function moSomExport(m,base){if(!moSomOn||m.som===false)return null;const w=await moSomWav(m);if(!w)return null;
  const nome=moNomeArq(m)+'_som'+MO_SOM_VER;
  const j=await fetch('/motion/som?base='+encodeURIComponent(base)+'&nome='+encodeURIComponent(nome),{method:'POST',body:w.blob}).then(r=>r.json());
  if(!j.ok)throw new Error(j.erro||'o servidor recusou o som');
  return {nome:nome+'.wav',caminho:j.caminho,tamanho:j.tamanho,duracao:Math.round(w.duracao*1000)/1000};}

// botão "Sons" (ao lado dos estilos): liga/desliga no preview e no export
function moSomBotao(){const b=document.getElementById('moSom');if(!b)return;b.setAttribute('aria-pressed',moSomOn?'true':'false');b.classList.toggle('on',moSomOn);b.textContent=moSomOn?'🔊 Sons':'🔇 Sons';
  b.title=moSomOn?'Efeitos sonoros ligados: tocam no preview e vão para o XML numa faixa de áudio própria':'Efeitos sonoros desligados';}
````

---

## 4. youtube.js

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\prototipo\youtube.js`
- Linhas: 105
- Inserts do YouTube só Creative Commons: busca, célula, prévia sincronizada, download e créditos.

````javascript
// ===== Inserts do YouTube — SÓ Creative Commons (05/12/2026, pedido do usuário) =====
// Busca pela YouTube Data API oficial com o filtro videoLicense=creativeCommon (CC BY: reuso permitido com crédito ao
// autor) e confere a licença de cada vídeo (videos.list → status.license). O preview usa o player oficial do YouTube
// (IFrame API), sincronizado com a agulha como os outros inserts. No "Exportar XML e Inserts" o servidor baixa só o
// trecho usado (yt-dlp, que confere a licença de novo) e o arquivo vai para a pasta inserts do projeto, junto com
// creditos_youtube.txt (título, canal, link e licença de cada vídeo usado).
// Usa os globais do index.html: keyVals, prev, prevcap, items, esc, $, insRange, verInsert, vcell, times, selTexto,
// termoBusca, videoPrincipal.

const YT_API='https://www.googleapis.com/youtube/v3/';
function ytHit(v){return v&&v.hits&&v.hits.length?v.hits[v.idx%v.hits.length]:null;}
function ytDurSeg(iso){const m=String(iso||'').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);if(!m)return 0;return (+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0);}
function ytFmt(s){s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');}
function ytLerTempo(t){const p=String(t||'').trim().split(':').map(x=>parseFloat(x.replace(',','.')));if(p.some(x=>!isFinite(x)))return null;return p.reduce((a,x)=>a*60+x,0);}
const ytDecod=s=>{const d=document.createElement('textarea');d.innerHTML=s;return d.value;};   // a API devolve títulos com &amp; etc.

async function ytBuscar(v){
  if(v.hits||v.loading||!keyVals.youtube)return;v.loading=true;v.err=null;
  try{
    const k=encodeURIComponent(keyVals.youtube),tent=[[v.q,'&relevanceLanguage=pt'],[v.q,'']];
    v.hits=[];
    for(const [q,lang] of tent){
      const u=YT_API+'search?part=snippet&type=video&videoLicense=creativeCommon&videoEmbeddable=true&safeSearch=strict&maxResults=15&q='+encodeURIComponent(q.slice(0,120))+lang+'&key='+k;
      const r=await fetch(u);const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||('YouTube respondeu '+r.status));
      const ids=(j.items||[]).map(x=>x.id&&x.id.videoId).filter(Boolean);if(!ids.length)continue;
      // confere licença, duração e se pode incorporar (1 unidade da cota)
      const r2=await fetch(YT_API+'videos?part=snippet,contentDetails,status&id='+ids.join(',')+'&key='+k);const j2=await r2.json();if(!r2.ok)throw new Error((j2.error&&j2.error.message)||('YouTube respondeu '+r2.status));
      const por=new Map((j2.items||[]).map(x=>[x.id,x]));
      v.hits=ids.map(id=>por.get(id)).filter(x=>x&&x.status&&x.status.license==='creativeCommon'&&x.status.embeddable!==false&&ytDurSeg(x.contentDetails.duration)>=3)
        .map(x=>({id:x.id,titulo:ytDecod(x.snippet.title),canal:ytDecod(x.snippet.channelTitle),canalId:x.snippet.channelId,
          thumb:(x.snippet.thumbnails.medium||x.snippet.thumbnails.default).url,dur:ytDurSeg(x.contentDetails.duration)}));
      if(v.hits.length){v.semPt=!lang;break;}
    }
  }catch(e){v.hits=[];v.err=String(e.message||e);}
  v.loading=false;}

// início do trecho dentro do vídeo do YouTube (por vídeo escolhido)
function ytInicio(v){const h=ytHit(v);if(!h)return 0;v.ini0=v.ini0||{};return v.ini0[h.id]||0;}
function ytChave(v){const h=ytHit(v);return h?h.id+':'+Math.round(ytInicio(v)*10):'';}

// HTML da célula do insert (coluna da direita da etapa Inserts)
function ytCelula(it,v){const h=ytHit(v);let s='';
  if(!keyVals.youtube)s+='<div class="th" data-p><span class="ytmsg">Sem a chave da YouTube Data API. Salve com o "Salvar Chaves.bat" (é gratuita, no Google Cloud).</span></div><div class="cap">YouTube · Creative Commons</div>';
  else if(h)s+='<div class="th" data-p><img alt="" src="'+esc(h.thumb)+'"><span class="badge">'+ytFmt(h.dur)+'</span><span class="ytcc">CC BY</span></div>'
    +'<div class="cap" title="'+esc(h.titulo+' — '+h.canal)+'">YouTube CC · '+esc(h.titulo)+' · <b>'+esc(h.canal)+'</b></div>';
  else s+='<div class="th" data-p><span class="ytmsg">'+(v.loading||!v.hits?'Buscando no YouTube (só Creative Commons)…':(v.err?esc(v.err):'Nenhum vídeo Creative Commons para "'+esc(v.q)+'". Tente outras palavras.'))+'</span></div><div class="cap">YouTube CC · '+esc(v.q)+'</div>';
  if(keyVals.youtube){
    s+='<div class="qrow"><input class="q" aria-label="Busca no YouTube"><button class="another">↻ Outro</button></div>';
    if(h)s+='<div class="ytini"><label>Começa em <input class="yi" value="'+ytFmt(ytInicio(v))+'" aria-label="Início do trecho no vídeo do YouTube (minutos:segundos)"></label>'
      +'<button type="button" class="yagora" title="Usa o ponto em que o vídeo do YouTube está no preview">usar ponto do preview</button>'
      +'<a href="https://www.youtube.com/watch?v='+esc(h.id)+'&t='+Math.round(ytInicio(v))+'s" target="_blank" rel="noopener">abrir no YouTube ↗</a></div>'
      +'<div class="cap">'+(v.hits&&v.hits.length>1?((v.idx%v.hits.length)+1)+' de '+v.hits.length+' · ':'')+(v.semPt?'sem resultados em português · ':'')+'crédito ao autor vai junto no export</div>';}
  return s;}
function ytLigar(it,el){const v=it.v;const q=el.querySelector('.q');if(!q)return;q.value=v.q;
  q.onchange=()=>{v.q=q.value.trim()||v.q;v.idx=0;v.hits=null;v.err=null;vcell(it);};
  el.querySelector('.another').onclick=()=>{v.idx++;vcell(it);ytVer(it);};
  const yi=el.querySelector('.yi');if(yi)yi.onchange=()=>{const s=ytLerTempo(yi.value),h=ytHit(v);if(s==null||!h)return;v.ini0=v.ini0||{};v.ini0[h.id]=Math.max(0,Math.min(s,h.dur-1));vcell(it);ytVer(it);};
  const ya=el.querySelector('.yagora');if(ya)ya.onclick=()=>{const h=ytHit(v);if(!h||!ytP||!ytP.getCurrentTime)return;
    // o player mostra o trecho a partir do início atual: o ponto que está na tela vira o novo início
    v.ini0=v.ini0||{};v.ini0[h.id]=Math.max(0,Math.min(ytP.getCurrentTime()-ytDesloc(it),h.dur-1));vcell(it);ytVer(it);};
  if(keyVals.youtube&&!v.hits&&!v.loading)ytBuscar(v).then(()=>{if(it.v===v){vcell(it);if(ytHit(v))ytVer(it);}});}
// quanto do trecho já passou na agulha (para o "usar ponto do preview")
function ytDesloc(it){const rg=insRange(it),m=videoPrincipal();if(!rg||!m)return 0;return Math.max(0,m.currentTime-rg[0]);}
// mostra o insert: leva a agulha até ele (o player sincroniza); sem prévia pronta, mostra o player solto
function ytVer(it){const v=it.v,h=ytHit(v);if(!h)return;if(verInsert(it))return;
  prev.innerHTML='<iframe class="ytsolto" src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(h.id)+'?start='+Math.floor(ytInicio(v))+'&autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1" title="'+esc(h.titulo)+'" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
  prevcap.textContent='Insert · YouTube (Creative Commons) · '+h.titulo+' · '+h.canal;}

// ---------- player oficial por cima do apresentador, sincronizado com a agulha ----------
let ytApi=null,ytP=null,ytPId=null,ytPPronto=false,ytUltSeek=0;
function ytCarregarApi(){if(ytApi)return ytApi;ytApi=new Promise(ok=>{if(window.YT&&window.YT.Player)return ok();const ant=window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady=()=>{if(ant)try{ant();}catch(e){}ok();};const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.appendChild(s);});return ytApi;}
function ytEsconder(){const o=prev.querySelector('.ytov');if(!o||o.hidden)return;o.hidden=true;if(ytP&&ytPPronto)try{ytP.pauseVideo();}catch(e){}}
// chamado pelo pintaInsert quando a agulha está num insert do YouTube
function ytPintaInsert(it,t,rg,main){const v=it.v,h=ytHit(v);if(!h){ytEsconder();return;}
  let o=prev.querySelector('.ytov');
  if(!o||!o.isConnected){o=document.createElement('div');o.className='ytov';o.innerHTML='<div class="ytbox"></div><div class="ytclick"></div>';prev.appendChild(o);
    o.querySelector('.ytclick').onclick=()=>{const m=videoPrincipal();if(!m)return;if(m.paused)tocar();else m.pause();};ytP=null;ytPId=null;ytPPronto=false;}
  o.hidden=false;const alvo=ytInicio(v)+Math.max(0,t-rg[0]);
  if(!ytP){ytPId=h.id;ytCarregarApi().then(()=>{if(ytP||!o.isConnected)return;
      ytP=new YT.Player(o.querySelector('.ytbox'),{videoId:h.id,host:'https://www.youtube-nocookie.com',playerVars:{controls:0,disablekb:1,modestbranding:1,rel:0,playsinline:1,mute:1,start:Math.floor(alvo),origin:location.origin},
        events:{onReady:()=>{ytPPronto=true;try{ytP.mute();}catch(e){}}}});});return;}
  if(!ytPPronto)return;
  try{
    if(ytPId!==h.id){ytPId=h.id;ytP.cueVideoById({videoId:h.id,startSeconds:alvo});ytUltSeek=performance.now();return;}
    const agora=performance.now(),cur=ytP.getCurrentTime(),st=ytP.getPlayerState();
    if(main.paused){if(st===1)ytP.pauseVideo();if(Math.abs(cur-alvo)>0.15&&agora-ytUltSeek>250){ytP.seekTo(alvo,true);ytUltSeek=agora;}}
    else{if(st!==1&&st!==3)ytP.playVideo();if(Math.abs(cur-alvo)>0.6&&agora-ytUltSeek>600){ytP.seekTo(alvo,true);ytUltSeek=agora;}}
  }catch(e){}}

// ---------- export ----------
function ytNomeArq(it){const h=ytHit(it.v),slug=String(it.v.q||'insert').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40);
  return 'youtube_'+h.id+'_'+Math.round(ytInicio(it.v))+'s'+(slug?'_'+slug:'')+'.mp4';}
// baixa só o trecho usado (duração do insert + 1 s de folga) pelo servidor local
async function ytBaixarTrecho(it){const h=ytHit(it.v),rg=insRange(it),dur=rg?Math.min(60,rg[1]-rg[0]+1):5;
  const j=await fetch('/youtube/baixar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:h.id,inicio:ytInicio(it.v),duracao:dur})}).then(r=>r.json());
  if(!j.ok)throw new Error(j.erro||'não deu para baixar');
  const r=await fetch(j.url);if(!r.ok)throw new Error('o servidor não entregou o arquivo');
  return {blob:await r.blob(),info:j};}
function ytCreditos(lista){const linhas=['Créditos dos vídeos do YouTube usados como insert (licença Creative Commons Atribuição — CC BY).',
  'A licença exige dar crédito ao autor: inclua estas linhas na descrição do vídeo ou nos créditos finais.',''];
  const vistos=new Set();lista.forEach(it=>{const h=ytHit(it.v);if(!h||vistos.has(h.id))return;vistos.add(h.id);
    linhas.push('"'+h.titulo+'" — '+h.canal+' — https://www.youtube.com/watch?v='+h.id+' — Licença CC BY (https://creativecommons.org/licenses/by/3.0/)');});
  return linhas.join('\r\n')+'\r\n';}
````

---

## 5. teste.js

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\prototipo\teste.js`
- Linhas: 79
- TEMPORÁRIO (desenvolvimento): Vídeo Teste, que salva e reabre um vídeo processado sem gastar API.

````javascript
// ===== "Vídeo Teste" (05/12/2026) — TEMPORÁRIO, só enquanto a plataforma está em desenvolvimento =====
// Guarda um vídeo já processado (transcrição da ElevenLabs + decupagem da IA + roteiro) no servidor local
// (Plataforma_Decupagem\teste_local\) e abre de novo com um clique, sem chamar as APIs. O vídeo continua na pasta dele:
// o servidor acha pelo nome + tamanho + assinatura e serve com Range; a cópia leve da prévia (formato que o navegador não
// toca) é enviada e fica guardada lá. Para tirar: apagar este arquivo, o <script> e o bloco #vteste do index.html,
// e o trecho /teste/ do abrir_plataforma.ps1.
let vtRes=null;   // última decupagem que a IA devolveu (montar é embrulhado para guardar)
{const orig=montar;montar=function(segs,res){vtRes=res||null;return orig(segs,res);};}

function vtMsg(t){const e=$('vtInfo');if(e)e.textContent=t;}
async function vtInfo(){
  if(!location.protocol.startsWith('http')){vtMsg('Abra pelo abrir_plataforma.ps1 para usar o Vídeo Teste.');$('vtBtn').disabled=true;return;}
  try{const j=await fetch('/teste/info',{cache:'no-store'}).then(r=>r.json());
    $('vtBtn').disabled=!j.ok;
    vtMsg(j.ok?'Salvo: '+j.nomes.join(' + ')+(j.salvoEm?' · '+new Date(j.salvoEm).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'')+'. Abre sem chamar as APIs.'
      :'Nenhum vídeo teste salvo ainda. Processe um vídeo normalmente e clique em "Salvar este vídeo como Vídeo Teste".');
  }catch(e){vtMsg('Servidor local indisponível.');}}
// o link de salvar aparece quando o vídeo atual já foi transcrito e decupado
setInterval(()=>{const b=$('vtSalvar');if(!b)return;const pode=ready&&fontes.length>0&&fontes.every(f=>f.tr)&&!fontes.some(f=>f.vt);b.hidden=!pode;},1000);

async function vtSalvar(){
  const b=$('vtSalvar');b.disabled=true;
  try{
    // vídeo que o navegador não toca: guarda a cópia leve da prévia (precisa estar pronta)
    if(fontes.some(f=>!f.ok)){vtMsg('Espere a cópia leve da prévia terminar e salve de novo.');return;}
    for(let i=0;i<fontes.length;i++){const f=fontes[i];if(!f.proxy)continue;
      vtMsg('Guardando a cópia leve'+(fontes.length>1?' da parte '+(i+1):'')+'…');
      const blob=await fetch(f.url).then(r=>r.blob());f._pxTipo=blob.type||'video/mp4';
      const r=await fetch('/teste/proxy?i='+i,{method:'POST',body:blob});if(!r.ok)throw new Error('o servidor recusou a cópia leve');}
    vtMsg('Procurando o vídeo no computador…');
    const pk={versao:1,segVer:SEG_VERSAO,salvoEm:new Date().toISOString(),idioma:$('lang2').value,falantes:nFalantes(),blocosAuto:$('blocosAuto').checked,
      roteiro:$('roteiro').value,res:vtRes,
      fontes:fontes.map(f=>({name:f.name,size:f.size,assin:f.assin||'',dur:f.dur,w:f.w,h:f.h,fps:f.fps,thumb:f.thumb||null,enq:f.enq||null,proxy:!!f.proxy,proxyTipo:f._pxTipo||'',tr:f.tr}))};
    const j=await fetch('/teste/salvar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(pk)}).then(r=>r.json());
    if(!j.ok)throw new Error(j.erro||'erro ao salvar');
    await vtInfo();vtMsg('✓ Vídeo Teste salvo. '+$('vtInfo').textContent);
  }catch(e){vtMsg('Não deu para salvar: '+(e.message||e));}
  finally{b.disabled=false;}}

async function vtAbrir(){
  const bt=$('vtBtn');bt.disabled=true;vtMsg('Abrindo o Vídeo Teste…');
  try{
    const p=await fetch('/teste/pacote',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('nenhum vídeo teste salvo');return r.json();});
    upToken++;   // cancela qualquer envio em andamento
    // opções da tela de upload como estavam quando o teste foi salvo
    if(p.idioma)$('lang2').value=p.idioma;
    document.querySelectorAll('#spk button').forEach(b=>{const on=+b.dataset.v===(p.falantes||1);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
    $('blocosAuto').checked=p.blocosAuto!==false;
    $('roteiro').value=p.roteiro||'';$('rotInfo').textContent=p.roteiro?p.roteiro.trim().length+' caracteres':'.txt, .md ou .docx';
    const v=encodeURIComponent(p.salvoEm||'');
    fontes=p.fontes.map((f,i)=>({file:null,name:f.name,size:f.size,assin:f.assin,dur:f.dur,w:f.w,h:f.h,fps:f.fps,thumb:f.thumb,enq:f.enq||undefined,
      tr:f.tr,trKey:'tr:'+f.name+':'+f.size+':'+(f.assin||'x'),url:'/teste/midia?i='+i+'&v='+v,ok:true,proxy:f.proxy,vt:true,off:0}));
    if(!fontes.length)throw new Error('pacote vazio');
    vid=fontes[0];PV=null;lastFiles=null;
    recalcOffsets(fontes.map((f,i)=>i));
    // mesmos passos do fim do envio normal (startUpload), com a transcrição e a decupagem guardadas
    // a decupagem guardada aponta para os trechos da época: usa a mesma versão da divisão em trechos
    const sv=p.segVer||1;
    const segs=[];fontes.forEach((f,i)=>segmentar(f.tr.words,sv).forEach(s=>{s.start+=f.off;s.end+=f.off;s.words.forEach(w=>{w.s+=f.off;w.e+=f.off;});s.parte=i;segs.push(s);}));
    segs.forEach((s,i)=>{s.id=i;});
    lastSegs=segs;decBase=fontes.length===1?fontes[0].trKey:'multi:'+hashTxt(fontes.map(f=>f.trKey).join('|'));
    validado=false;conferido=false;valEditando=false;moVisto=false;
    if(typeof moList!=='undefined'){moList=[];moSel=null;moIgn=new Set();}
    montar(segs,p.res||null);
    ready=true;
    $('drop').hidden=true;$('upfile').hidden=false;$('retry').hidden=true;$('semia').hidden=true;
    $('enviar').hidden=false;$('enviar').disabled=true;$('enviar').textContent='Enviado';$('goed').hidden=false;$('goed').disabled=false;
    $('upnote').textContent='Vídeo Teste carregado do computador: transcrição e decupagem guardadas, sem chamar as APIs.';
    $('proc').innerHTML='';
    try{procEstado={states:['ok','ok','ok','ok'],pct:[100,100,100,100],msgs:[]};pintaProcbar();}catch(e){}
    pintaFontes();paintSteps('up');setProg(1);
    vtMsg('✓ Vídeo Teste aberto.');
    go('cut');
  }catch(e){vtMsg('Não deu para abrir: '+(e.message||e));}
  finally{bt.disabled=false;}}

$('vtBtn').onclick=vtAbrir;$('vtSalvar').onclick=vtSalvar;
vtInfo();
````

---

## 6. abrir_plataforma.ps1

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\abrir_plataforma.ps1`
- Linhas: 386
- Servidor local (HttpListener): página, chaves, exportação, motion (ffmpeg), YouTube (yt-dlp), Vídeo Teste. Salvar em UTF-8 COM BOM.

````powershell
# Abre o protótipo da plataforma de decupagem no navegador e faz o papel do "servidor" no teste local:
#  - serve a pasta prototipo em http://127.0.0.1:8765/
#  - POST /exportar recebe o plano e os gráficos montados na página, grava os JSON ao lado do vídeo
#    e roda o gerador do CT (Videos_CT/scripts/gerar_video_ct.ps1), que cria o XML para o Premiere.
# Uso: clique com o botão direito > Executar com o PowerShell (ou: powershell -ExecutionPolicy Bypass -File abrir_plataforma.ps1)
# Para encerrar, feche esta janela.
param([switch]$SemNavegador)
$ErrorActionPreference = 'Stop'
$raiz = Join-Path $PSScriptRoot 'prototipo'
$gerador = Join-Path (Split-Path $PSScriptRoot) 'Videos_CT\scripts\gerar_video_ct.ps1'
$porta = 8765
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css'; '.jpg'='image/jpeg'; '.png'='image/png'; '.mp3'='audio/mpeg'; '.mp4'='video/mp4'; '.json'='application/json' }

$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://127.0.0.1:$porta/")
try { $l.Start() } catch {
    # a porta já está em uso: provavelmente a plataforma já está aberta em outra janela -> só abre o navegador
    $jaAberta = $false
    try { $r = Invoke-WebRequest "http://127.0.0.1:$porta/" -UseBasicParsing -TimeoutSec 3; $jaAberta = ($r.StatusCode -eq 200) } catch {}
    if ($jaAberta) { Write-Host "A plataforma já estava aberta. Abrindo o navegador..."; if (-not $SemNavegador) { Start-Process "http://127.0.0.1:$porta/" }; exit 2 }
    Write-Host "Não deu para abrir a porta $porta : $($_.Exception.Message)"
    exit 1
}
Write-Host "Plataforma aberta em http://127.0.0.1:$porta/  (feche esta janela para encerrar)"
if (-not $SemNavegador) { Start-Process "http://127.0.0.1:$porta/" }

function Responder($ctx, [int]$status, [string]$tipo, [byte[]]$bytes) {
    $ctx.Response.StatusCode = $status
    $ctx.Response.ContentType = $tipo
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
}
function ResponderJson($ctx, [int]$status, $obj) {
    Responder $ctx $status 'application/json; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 6)))
}

# Impressão digital do conteúdo, igual à da página (assinaturaArquivo no index.html): SHA-256 de 3 trechos de 64 KB
# a 25%, 50% e 75% do arquivo, 16 primeiros dígitos hex. Nome + tamanho não bastam: câmeras Sony gravam arquivos de mesmo
# nome e mesmo tamanho em projetos diferentes (video_06 do PPP_GR2 e do PP_GR4, 02/12).
function Assinatura-Arquivo([string]$caminho) {
    $fs = [IO.File]::OpenRead($caminho)
    try {
        [int64]$n = $fs.Length; [int64]$L = [math]::Min([int64]65536, $n); $ms = New-Object IO.MemoryStream
        foreach ($p in 0.25, 0.5, 0.75) {
            [int64]$o = [math]::Min([int64][math]::Floor([double]$n * $p), [math]::Max([int64]0, $n - $L))
            $fs.Position = $o; $b = New-Object byte[] $L; $lidos = 0
            while ($lidos -lt $L) { $r = $fs.Read($b, $lidos, $L - $lidos); if ($r -le 0) { break }; $lidos += $r }
            $ms.Write($b, 0, $lidos)
        }
        $h = [Security.Cryptography.SHA256]::Create().ComputeHash($ms.ToArray())
        return (($h[0..7] | ForEach-Object { $_.ToString('x2') }) -join '')
    } finally { $fs.Dispose() }
}
# confere se o arquivo achado (nome + tamanho já batendo) é mesmo o enviado, quando a página mandou a impressão digital
function Confere-Assinatura($m, [string]$caminho) {
    if (-not $m.assinatura) { return $true }
    try { return (Assinatura-Arquivo $caminho) -eq $m.assinatura } catch { return $false }
}
function Chave-Midia($m) { "$($m.nome)|$($m.tamanho)|$($m.assinatura)" }
# Procura arquivos pelo nome e tamanho (bytes) na pasta do usuário e nos outros discos, com limite de tempo.
# Devolve um hashtable "nome|tamanho|assinatura" -> caminho completo.
function Localizar-Midias($lista, [int]$limiteSeg = 25) {
    $res = @{}; $quero = @{}; $chaves = @{}
    foreach ($m in $lista) { if ($m.nome) { $quero["$($m.nome)".ToLower()] = $true; $chaves[(Chave-Midia $m)] = $true } }
    if (-not $quero.Count) { return $res }
    # o mesmo arquivo pode vir repetido (ex.: "camera" e "cameras[0]"): conta cada nome+tamanho uma vez só,
    # senão a busca nunca "acha todos" e vai até o limite de tempo
    $total = $chaves.Count
    $pular = @('appdata', 'node_modules', '$recycle.bin', 'windows', 'program files', 'program files (x86)', 'programdata', 'system volume information', '.git')
    $raizes = New-Object System.Collections.Generic.Queue[string]
    $raizes.Enqueue($env:USERPROFILE)
    foreach ($d in [IO.DriveInfo]::GetDrives()) { if ($d.DriveType -in 'Fixed', 'Removable' -and $d.IsReady -and $d.Name -ne "$($env:SystemDrive)\") { $raizes.Enqueue($d.Name) } }
    $relogio = [Diagnostics.Stopwatch]::StartNew()
    # primeiro olha as pastas onde já achou vídeos antes (lista guardada em %APPDATA%), que é o caso comum
    $arqPastas = Join-Path $env:APPDATA 'PlataformaDecupagem\pastas_recentes.txt'
    $recentes = @(); if (Test-Path -LiteralPath $arqPastas) { $recentes = @(Get-Content -LiteralPath $arqPastas -Encoding UTF8 | Where-Object { $_ }) }
    foreach ($p in $recentes) {
        foreach ($m in $lista) {
            $f = Join-Path $p $m.nome
            $k = Chave-Midia $m
            if (-not $res.ContainsKey($k) -and (Test-Path -LiteralPath $f -PathType Leaf) -and (Get-Item -LiteralPath $f).Length -eq [int64]$m.tamanho -and (Confere-Assinatura $m $f)) { $res[$k] = $f }
        }
    }
    while ($raizes.Count -and $relogio.Elapsed.TotalSeconds -lt $limiteSeg -and $res.Count -lt $total) {
        $dir = $raizes.Dequeue()
        try {
            foreach ($f in [IO.Directory]::EnumerateFiles($dir)) {
                $n = [IO.Path]::GetFileName($f)
                if ($quero.ContainsKey($n.ToLower())) {
                    $tam = (New-Object IO.FileInfo $f).Length
                    foreach ($m in $lista) { $k = Chave-Midia $m; if (-not $res.ContainsKey($k) -and $m.nome -ieq $n -and [int64]$m.tamanho -eq $tam -and (Confere-Assinatura $m $f)) { $res[$k] = $f } }
                }
            }
            foreach ($s in [IO.Directory]::EnumerateDirectories($dir)) {
                $nome = [IO.Path]::GetFileName($s).ToLower()
                if ($pular -contains $nome -or $nome.StartsWith('.')) { continue }
                if (([IO.File]::GetAttributes($s) -band [IO.FileAttributes]::ReparsePoint)) { continue }
                $raizes.Enqueue($s)
            }
        } catch {}
    }
    Write-Host ("Procura de mídia: {0} de {1} achado(s) em {2:0.0} s" -f $res.Count, $total, $relogio.Elapsed.TotalSeconds)
    if ($res.Count) {
        $novas = @($res.Values | ForEach-Object { Split-Path $_ }) + $recentes | Select-Object -Unique -First 30
        try { New-Item -ItemType Directory -Force (Split-Path $arqPastas) | Out-Null; [IO.File]::WriteAllLines($arqPastas, [string[]]$novas, (New-Object Text.UTF8Encoding($false))) } catch {}
    }
    return $res
}

while ($l.IsListening) {
    $ctx = $l.GetContext()
    try {
        $req = $ctx.Request
        if ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/chaves') {
            # entrega as chaves salvas (salvar_chaves.ps1) só para a própria página, aberta em 127.0.0.1
            $origem = $req.Headers['Origin']; $hostH = $req.Headers['Host']
            if ($hostH -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ erro = 'origem não permitida' }; continue }
            $arqChaves = Join-Path $env:APPDATA 'PlataformaDecupagem\chaves.json'
            $saidaChaves = @{}
            if (Test-Path -LiteralPath $arqChaves) {
                $jc = Get-Content -LiteralPath $arqChaves -Raw -Encoding UTF8 | ConvertFrom-Json
                foreach ($p in $jc.PSObject.Properties) {
                    try {
                        $ss = ConvertTo-SecureString $p.Value
                        $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)
                        try { $saidaChaves[$p.Name] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
                    } catch {}
                }
            }
            $ctx.Response.AddHeader('Cache-Control', 'no-store')
            ResponderJson $ctx 200 $saidaChaves
            continue
        }
        if ($req.Url.AbsolutePath.StartsWith('/youtube/')) {
            # Inserts do YouTube (05/12/2026, pedido do usuário): SÓ vídeos Creative Commons (CC BY, reuso permitido com crédito).
            # A página busca pela API oficial (filtro videoLicense=creativeCommon) e mostra no player oficial; no export pede
            # aqui só o TRECHO usado. O yt-dlp confere de novo a licença (--match-filter) antes de baixar; sem CC, não baixa.
            $origem = $req.Headers['Origin']
            if ($req.Headers['Host'] -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ ok = $false; erro = 'origem não permitida' }; continue }
            $raizYt = Join-Path $env:TEMP 'PlataformaDecupagem\youtube'
            if ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/youtube/arquivo') {
                $n = [string]$req.QueryString['n']
                $arqY = Join-Path $raizYt $n
                if ($n -notmatch '^yt_[A-Za-z0-9_-]{11}_\d+_\d+\.mp4$' -or -not (Test-Path -LiteralPath $arqY)) { ResponderJson $ctx 404 @{ ok = $false; erro = 'arquivo não encontrado' }; continue }
                Responder $ctx 200 'video/mp4' ([IO.File]::ReadAllBytes($arqY)); continue
            }
            if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath -eq '/youtube/baixar') {
                $d = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
                $idY = [string]$d.id; $ini = [Math]::Max(0, [double]$d.inicio); $dur = [Math]::Min(120, [Math]::Max(1, [double]$d.duracao))
                if ($idY -notmatch '^[A-Za-z0-9_-]{11}$') { ResponderJson $ctx 400 @{ ok = $false; erro = 'id inválido' }; continue }
                $yd = Get-Command yt-dlp -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
                if (-not $yd) { $c = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\yt-dlp.exe'; if (Test-Path -LiteralPath $c) { $yd = $c } }
                if (-not $yd) { $c = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages') -Filter 'yt-dlp.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName; if ($c) { $yd = $c } }
                if (-not $yd) { ResponderJson $ctx 200 @{ ok = $false; erro = 'o yt-dlp não está instalado neste computador (instale com: winget install yt-dlp)' }; continue }
                $ff = Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
                if (-not $ff) { $ff = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe' }
                New-Item -ItemType Directory -Force $raizYt | Out-Null
                $s0 = [int][Math]::Floor($ini); $s1 = [int][Math]::Ceiling($ini + $dur)
                $nome = "yt_{0}_{1}_{2}.mp4" -f $idY, $s0, $s1; $saidaY = Join-Path $raizYt $nome
                if (-not (Test-Path -LiteralPath $saidaY)) {
                    $errY = Join-Path $raizYt ("erro_{0}.txt" -f $idY)
                    $argsY = @('--no-playlist', '--no-warnings', '--quiet', '--match-filter', '"license~=''(?i)creative commons''"',
                        '-f', '"bv*[vcodec^=avc1][height<=1080]/bv*[height<=1080]"', '--download-sections', ('"*{0}-{1}"' -f $s0, $s1), '--force-keyframes-at-cuts',
                        '--remux-video', 'mp4', '-o', ('"' + $saidaY + '"'), ('"https://www.youtube.com/watch?v=' + $idY + '"'))
                    if (Test-Path -LiteralPath $ff) { $argsY = @('--ffmpeg-location', ('"' + (Split-Path $ff) + '"')) + $argsY }
                    $p = Start-Process -FilePath $yd -ArgumentList $argsY -NoNewWindow -Wait -PassThru -RedirectStandardError $errY
                    if (-not (Test-Path -LiteralPath $saidaY)) {
                        $e = if (Test-Path -LiteralPath $errY) { (Get-Content -LiteralPath $errY -Raw) } else { '' }
                        if (-not $e) { $e = 'o vídeo não está marcado como Creative Commons no YouTube (ou não pôde ser baixado)' }
                        ResponderJson $ctx 200 @{ ok = $false; erro = ([string]$e).Trim() }; continue
                    }
                }
                # largura/altura reais do trecho
                $w = 1920; $h = 1080
                $fp = $ff -replace 'ffmpeg\.exe$', 'ffprobe.exe'
                if (Test-Path -LiteralPath $fp) { $wh = & $fp -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 $saidaY; if ($wh -match '^(\d+),(\d+)') { $w = [int]$Matches[1]; $h = [int]$Matches[2] } }
                Write-Host ("YouTube (CC): {0} {1}-{2} s" -f $idY, $s0, $s1)
                ResponderJson $ctx 200 @{ ok = $true; url = "/youtube/arquivo?n=$nome"; tamanho = (Get-Item -LiteralPath $saidaY).Length; largura = $w; altura = $h; duracao = ($s1 - $s0) }; continue
            }
            ResponderJson $ctx 404 @{ ok = $false; erro = 'não encontrado' }; continue
        }
        if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath -eq '/exportar') {
            # A página não sabe em que pasta o vídeo está (o navegador não informa). O servidor procura o vídeo e os inserts
            # enviados pelo nome + tamanho no PC; o que não achar entra offline no XML e o Premiere pede para localizar.
            # O XML é gerado numa pasta temporária e volta para a página, que faz o download.
            $corpo = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd()
            $dados = $corpo | ConvertFrom-Json
            $plano = $dados.plano; $graficos = $dados.graficos
            # vídeo em partes: "cameras" traz um arquivo por parte ("camera" é a primeira, mantida por compatibilidade)
            $procurar = @(@($plano.camera) + @($plano.cameras) + @($plano.broll) | Where-Object { $_ })
            $achados = Localizar-Midias $procurar
            $offline = @()
            foreach ($m in $procurar) {
                $k = Chave-Midia $m
                if ($achados.ContainsKey($k)) { $m.caminho = $achados[$k] -replace '\\', '/' }
                else { $m.caminho = "C:/MIDIA_OFFLINE/$($m.nome)"; $offline += $m.nome }
            }
            $plano | Add-Member -NotePropertyName permitirOffline -NotePropertyValue $true -Force
            $pasta = Join-Path $env:TEMP ('PlataformaDecupagem\' + (Get-Date -Format 'yyyyMMdd_HHmmss'))
            New-Item -ItemType Directory -Force $pasta | Out-Null
            $plano.saidaXml = (Join-Path $pasta ($plano.nome + '.xml')) -replace '\\', '/'
            $utf8 = New-Object Text.UTF8Encoding($false)
            $arqPlano = Join-Path $pasta ($plano.nome + '_plano.json')
            [IO.File]::WriteAllText($arqPlano, ($plano | ConvertTo-Json -Depth 10), $utf8)
            $saida = & powershell -NoProfile -ExecutionPolicy Bypass -File $gerador -Plano $arqPlano 2>&1 | Out-String
            $xml = $plano.saidaXml -replace '/', '\'
            $ok = Test-Path -LiteralPath $xml
            Write-Host ("Exportado: {0} ({1})" -f $xml, $(if ($ok) { 'ok' } else { 'falhou' }))
            $textoXml = if ($ok) { [IO.File]::ReadAllText($xml, [Text.Encoding]::UTF8) } else { '' }
            ResponderJson $ctx 200 @{ ok = $ok; xmlTexto = $textoXml; achados = @($procurar | Where-Object { $offline -notcontains $_.nome } | ForEach-Object { $_.caminho }); offline = $offline; relatorio = $saida.Trim() }
            continue
        }
        if ($req.Url.AbsolutePath.StartsWith('/teste/')) {
            # "Vídeo Teste" (05/12/2026, temporário, só para o desenvolvimento): guarda um vídeo já processado (transcrição +
            # decupagem da IA + roteiro) em Plataforma_Decupagem\teste_local\ para abrir de novo sem chamar as APIs.
            # O vídeo fica onde está (o servidor acha pelo nome + tamanho + assinatura e serve com Range); a cópia leve da
            # prévia (vídeos que o navegador não toca) é enviada pela página e fica guardada aqui.
            $origem = $req.Headers['Origin']
            if ($req.Headers['Host'] -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ ok = $false; erro = 'origem não permitida' }; continue }
            $dirT = Join-Path $PSScriptRoot 'teste_local'; $arqPack = Join-Path $dirT 'pacote.json'; $arqMid = Join-Path $dirT 'midias.json'
            $caminhoT = $req.Url.AbsolutePath
            if ($req.HttpMethod -eq 'GET' -and $caminhoT -eq '/teste/info') {
                if (Test-Path -LiteralPath $arqMid) { $mi = Get-Content -LiteralPath $arqMid -Raw -Encoding UTF8 | ConvertFrom-Json; ResponderJson $ctx 200 @{ ok = $true; nomes = @($mi.midias | ForEach-Object { $_.nome }); salvoEm = $mi.salvoEm } }
                else { ResponderJson $ctx 200 @{ ok = $false } }
                continue
            }
            if ($req.HttpMethod -eq 'GET' -and $caminhoT -eq '/teste/pacote') {
                if (-not (Test-Path -LiteralPath $arqPack)) { ResponderJson $ctx 404 @{ ok = $false; erro = 'nenhum vídeo teste salvo' }; continue }
                $ctx.Response.AddHeader('Cache-Control', 'no-store')
                Responder $ctx 200 'application/json; charset=utf-8' ([IO.File]::ReadAllBytes($arqPack)); continue
            }
            if ($req.HttpMethod -eq 'POST' -and $caminhoT -eq '/teste/proxy') {
                $n = 0; if (-not [int]::TryParse([string]$req.QueryString['i'], [ref]$n) -or $n -lt 0 -or $n -gt 50) { ResponderJson $ctx 400 @{ ok = $false; erro = 'índice inválido' }; continue }
                New-Item -ItemType Directory -Force $dirT | Out-Null
                $fs = [IO.File]::Create((Join-Path $dirT "proxy_$n.bin")); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
                ResponderJson $ctx 200 @{ ok = $true }; continue
            }
            if ($req.HttpMethod -eq 'POST' -and $caminhoT -eq '/teste/salvar') {
                $corpoT = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd()
                $pk = $corpoT | ConvertFrom-Json
                $orig = @($pk.fontes | Where-Object { -not $_.proxy } | ForEach-Object { [pscustomobject]@{ nome = $_.name; tamanho = $_.size; assinatura = $_.assin } })
                $achT = if ($orig.Count) { Localizar-Midias $orig 90 } else { @{} }
                $mids = @(); $faltam = @(); $k = 0
                foreach ($f in $pk.fontes) {
                    if ($f.proxy) { $mids += [pscustomobject]@{ nome = $f.name; caminho = (Join-Path $dirT "proxy_$k.bin"); tipo = [string]$f.proxyTipo } }
                    else {
                        $ch = Chave-Midia ([pscustomobject]@{ nome = $f.name; tamanho = $f.size; assinatura = $f.assin })
                        if ($achT.ContainsKey($ch)) { $ext = [IO.Path]::GetExtension($achT[$ch]).ToLower(); $mids += [pscustomobject]@{ nome = $f.name; caminho = $achT[$ch]; tipo = $(if ($ext -eq '.mov') { 'video/quicktime' } elseif ($ext -eq '.webm') { 'video/webm' } else { 'video/mp4' }) } }
                        else { $faltam += $f.name }
                    }
                    $k++
                }
                if ($faltam.Count) { ResponderJson $ctx 200 @{ ok = $false; erro = ('não achei no computador: ' + ($faltam -join ', ')) }; continue }
                New-Item -ItemType Directory -Force $dirT | Out-Null
                $utf8T = New-Object Text.UTF8Encoding($false)
                [IO.File]::WriteAllText($arqPack, $corpoT, $utf8T)
                [IO.File]::WriteAllText($arqMid, (@{ salvoEm = $pk.salvoEm; midias = $mids } | ConvertTo-Json -Depth 4), $utf8T)
                Write-Host ("Vídeo Teste salvo: {0}" -f (($pk.fontes | ForEach-Object { $_.name }) -join ', '))
                ResponderJson $ctx 200 @{ ok = $true }; continue
            }
            if ($req.HttpMethod -eq 'GET' -and $caminhoT -eq '/teste/midia') {
                # vídeo com Range, em pedaços de até 8 MB por resposta (o servidor atende um pedido por vez)
                $n = 0; [void][int]::TryParse([string]$req.QueryString['i'], [ref]$n)
                $mi = Get-Content -LiteralPath $arqMid -Raw -Encoding UTF8 | ConvertFrom-Json; $m = @($mi.midias)[$n]
                if (-not $m -or -not (Test-Path -LiteralPath $m.caminho)) { Responder $ctx 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('não encontrado')); continue }
                $fsM = [IO.File]::Open($m.caminho, 'Open', 'Read', 'ReadWrite')
                try {
                    $len = $fsM.Length; $ini = [int64]0; $fim = $len - 1
                    $rg = [string]$req.Headers['Range']
                    if ($rg -match 'bytes=(\d*)-(\d*)') {
                        if ($matches[1]) { $ini = [int64]$matches[1]; if ($matches[2]) { $fim = [int64]$matches[2] } }
                        elseif ($matches[2]) { $ini = [Math]::Max([int64]0, $len - [int64]$matches[2]) }
                    }
                    if ($ini -ge $len) { $ctx.Response.StatusCode = 416; $ctx.Response.AddHeader('Content-Range', "bytes */$len"); $ctx.Response.Close(); continue }
                    # 05/12: pedaços de 2 MB e escrita com tempo-limite. O <video> para de ler a resposta quando já tem
                    # bastante vídeo guardado; com a escrita síncrona o servidor (um pedido por vez) ficava preso para sempre.
                    $fim = [Math]::Min([Math]::Min($fim, $ini + 2MB - 1), $len - 1)
                    $res = $ctx.Response
                    $res.StatusCode = 206; $res.ContentType = $(if ($m.tipo) { $m.tipo } else { 'video/mp4' })
                    $res.AddHeader('Accept-Ranges', 'bytes'); $res.AddHeader('Content-Range', "bytes $ini-$fim/$len")
                    $res.ContentLength64 = $fim - $ini + 1
                    [void]$fsM.Seek($ini, 'Begin'); $buf = New-Object byte[] 256KB; $falta = $fim - $ini + 1; $abortou = $false
                    try {
                        while ($falta -gt 0) {
                            $lido = $fsM.Read($buf, 0, [int][Math]::Min($buf.Length, $falta)); if ($lido -le 0) { break }
                            $tk = $res.OutputStream.WriteAsync($buf, 0, $lido)
                            if (-not $tk.Wait(3000)) { $abortou = $true; break }   # navegador parou de ler: larga este pedido
                            $falta -= $lido
                        }
                    } catch { $abortou = $true }
                    if ($abortou) { try { $res.Abort() } catch {} } else { try { $res.Close() } catch {} }
                } finally { $fsM.Close() }
                continue
            }
            ResponderJson $ctx 404 @{ ok = $false; erro = 'não encontrado' }; continue
        }
        if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath.StartsWith('/motion/')) {
            # Etapa Motion (05/12/2026): a página desenha cada quadro do motion (canvas 1920x1080 com fundo transparente)
            # e manda o PNG aqui (/motion/quadro); no fim (/motion/fechar) o ffmpeg monta um .mov ProRes 4444 com alfa em
            # Documentos\Plataforma Decupagem\Motion\<vídeo>\. Quadros parados vêm como "copia=1" (duplica o anterior).
            $origem = $req.Headers['Origin']
            if ($req.Headers['Host'] -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ ok = $false; erro = 'origem não permitida' }; continue }
            $raizMo = Join-Path $env:TEMP 'PlataformaDecupagem\motion'
            if ($req.Url.AbsolutePath -eq '/motion/quadro') {
                $id = [string]$req.QueryString['id']; $n = 0
                if ($id -notmatch '^[A-Za-z0-9_-]{1,40}$' -or -not [int]::TryParse([string]$req.QueryString['n'], [ref]$n) -or $n -lt 0 -or $n -gt 99999) { ResponderJson $ctx 400 @{ ok = $false; erro = 'quadro inválido' }; continue }
                $dirQ = Join-Path $raizMo $id
                if ($n -eq 0) { if (Test-Path -LiteralPath $dirQ) { Remove-Item -LiteralPath $dirQ -Recurse -Force }; New-Item -ItemType Directory -Force $dirQ | Out-Null }
                # raw=1 (05/12/2026): o quadro vem como pixels RGBA 1920x1080 comprimidos em gzip (~35 KB). O PNG do navegador
                # chegava a levar 1 s por quadro; o gzip leva ~0,1 s. No fechar, os quadros descomprimidos vão direto para o ffmpeg.
                $extQ = if ($req.QueryString['raw']) { 'gz' } else { 'png' }
                $arqQ = Join-Path $dirQ ("f_{0:D5}.$extQ" -f $n)
                if ($req.QueryString['copia']) { [IO.File]::Copy((Join-Path $dirQ ("f_{0:D5}.$extQ" -f ($n - 1))), $arqQ, $true) }
                else { $fs = [IO.File]::Create($arqQ); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() } }
                ResponderJson $ctx 200 @{ ok = $true }; continue
            }
            if ($req.Url.AbsolutePath -eq '/motion/som') {
                # efeito sonoro do motion (05/12/2026): a página sintetiza o WAV e manda aqui; fica ao lado do .mov
                $baseMo = (([string]$req.QueryString['base']) -replace '[\\/:*?"<>|]', '_').Trim(' .'); $nomeMo = (([string]$req.QueryString['nome']) -replace '[\\/:*?"<>|]', '_').Trim(' .')
                if (-not $baseMo -or -not $nomeMo -or $req.ContentLength64 -gt 50MB) { ResponderJson $ctx 400 @{ ok = $false; erro = 'som inválido' }; continue }
                $destMo = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ("Plataforma Decupagem\Motion\" + $baseMo)
                New-Item -ItemType Directory -Force $destMo | Out-Null
                $outS = Join-Path $destMo ($nomeMo + '.wav')
                $fs = [IO.File]::Create($outS); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
                ResponderJson $ctx 200 @{ ok = $true; caminho = ($outS -replace '\\', '/'); tamanho = (Get-Item -LiteralPath $outS).Length }; continue
            }
            if ($req.Url.AbsolutePath -eq '/motion/fechar') {
                $d = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
                $baseMo = (([string]$d.base) -replace '[\\/:*?"<>|]', '_').Trim(' .'); $nomeMo = (([string]$d.nome) -replace '[\\/:*?"<>|]', '_').Trim(' .')
                if (-not $baseMo -or -not $nomeMo) { ResponderJson $ctx 400 @{ ok = $false; erro = 'nome inválido' }; continue }
                $destMo = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ("Plataforma Decupagem\Motion\" + $baseMo)
                $outMo = Join-Path $destMo ($nomeMo + '.mov')
                if ($d.soConferir) {
                    if (Test-Path -LiteralPath $outMo) { ResponderJson $ctx 200 @{ ok = $true; caminho = ($outMo -replace '\\', '/'); tamanho = (Get-Item -LiteralPath $outMo).Length } }
                    else { ResponderJson $ctx 200 @{ ok = $false } }
                    continue
                }
                $id = [string]$d.id
                $rawMo = ($id -match '^[A-Za-z0-9_-]{1,40}$') -and (Test-Path -LiteralPath (Join-Path $raizMo "$id\f_00000.gz"))
                if ($id -notmatch '^[A-Za-z0-9_-]{1,40}$' -or (-not $rawMo -and -not (Test-Path -LiteralPath (Join-Path $raizMo "$id\f_00000.png")))) { ResponderJson $ctx 400 @{ ok = $false; erro = 'quadros não encontrados' }; continue }
                $dirQ = Join-Path $raizMo $id
                $ff = Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
                if (-not $ff) { $ff = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe' }
                if (-not (Test-Path -LiteralPath $ff)) { ResponderJson $ctx 200 @{ ok = $false; erro = 'ffmpeg não encontrado neste computador' }; continue }
                New-Item -ItemType Directory -Force $destMo | Out-Null
                $tmpMo = Join-Path $dirQ 'saida.mov'; $errMo = Join-Path $dirQ 'ffmpeg_erro.txt'
                $argsMo = @('-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30000/1001', '-i', ('"' + (Join-Path $dirQ 'f_%05d.png') + '"'),
                    '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', ('"' + $tmpMo + '"'))
                if ($rawMo) {
                    # pixels crus pela entrada padrão do ffmpeg (via cmd, para o erro ir para o arquivo)
                    $argsRaw = '"' + $ff + '" -y -hide_banner -loglevel error -f rawvideo -pix_fmt rgba -s 1920x1080 -framerate 30000/1001 -i - -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le -vendor apl0 "' + $tmpMo + '" 2> "' + $errMo + '"'
                    $psi = New-Object Diagnostics.ProcessStartInfo; $psi.FileName = 'cmd.exe'; $psi.Arguments = '/d /s /c "' + $argsRaw + '"'
                    $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
                    $p = [Diagnostics.Process]::Start($psi)
                    try {
                        foreach ($fq in (Get-ChildItem -LiteralPath $dirQ -Filter 'f_*.gz' | Sort-Object Name)) {
                            $fs = [IO.File]::OpenRead($fq.FullName); $gz = New-Object IO.Compression.GZipStream($fs, [IO.Compression.CompressionMode]::Decompress)
                            try { $gz.CopyTo($p.StandardInput.BaseStream) } finally { $gz.Close(); $fs.Close() }
                        }
                    } catch {} finally { try { $p.StandardInput.Close() } catch {} }
                    $p.WaitForExit()
                } else {
                    $p = Start-Process -FilePath $ff -ArgumentList $argsMo -NoNewWindow -Wait -PassThru -RedirectStandardError $errMo
                }
                if ($p.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $tmpMo)) {
                    $err = if (Test-Path -LiteralPath $errMo) { (Get-Content -LiteralPath $errMo -Raw) } else { '' }
                    ResponderJson $ctx 200 @{ ok = $false; erro = ('ffmpeg falhou: ' + $err).Trim() }; continue
                }
                Move-Item -LiteralPath $tmpMo -Destination $outMo -Force
                try { Remove-Item -LiteralPath $dirQ -Recurse -Force } catch {}
                Write-Host ("Motion: {0}" -f $outMo)
                ResponderJson $ctx 200 @{ ok = $true; caminho = ($outMo -replace '\\', '/'); tamanho = (Get-Item -LiteralPath $outMo).Length }; continue
            }
        }
        $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
        if (-not $rel) { $rel = 'index.html' }
        $arq = [IO.Path]::GetFullPath((Join-Path $raiz $rel))
        if (-not $arq.StartsWith($raiz) -or -not (Test-Path -LiteralPath $arq -PathType Leaf)) { Responder $ctx 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('não encontrado')); continue }
        $tipo = $tipos[[IO.Path]::GetExtension($arq).ToLower()]; if (-not $tipo) { $tipo = 'application/octet-stream' }
        Responder $ctx 200 $tipo ([IO.File]::ReadAllBytes($arq))
    } catch {
        Write-Host "Erro: $($_.Exception.Message)"
        try { ResponderJson $ctx 500 @{ ok = $false; erro = $_.Exception.Message } } catch {}
    }
}
````

---

## 7. salvar_chaves.ps1

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\salvar_chaves.ps1`
- Linhas: 46
- Guarda as chaves criptografadas com DPAPI. Salvar em UTF-8 COM BOM.

````powershell
# Guarda as chaves da plataforma neste computador, criptografadas para o seu usuário do Windows (DPAPI).
# Só o seu usuário, neste PC, consegue abrir o arquivo. A plataforma (abrir_plataforma.ps1) lê e preenche os campos.
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $env:APPDATA 'PlataformaDecupagem'
$arq = Join-Path $pasta 'chaves.json'
New-Item -ItemType Directory -Force $pasta | Out-Null

$atuais = @{}
if (Test-Path -LiteralPath $arq) {
    $j = Get-Content -LiteralPath $arq -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($p in $j.PSObject.Properties) { $atuais[$p.Name] = $p.Value }
}

$campos = @(
    @{ id = 'elevenlabs'; nome = 'ElevenLabs (transcrição)' },
    @{ id = 'anthropic';  nome = 'Anthropic ou OpenRouter (decupagem com IA)' },
    @{ id = 'pixabay';    nome = 'Pixabay (vídeos de banco, opcional)' },
    @{ id = 'youtube';    nome = 'YouTube Data API (busca de vídeos Creative Commons, opcional)' }
)

Write-Host ''
Write-Host 'Salvar chaves da plataforma de decupagem' -ForegroundColor Cyan
Write-Host 'Cole cada chave e aperte Enter. O que você digita não aparece na tela.'
Write-Host 'Deixe em branco para manter a chave já salva (ou para pular).'
Write-Host 'Digite um - (hífen) para apagar uma chave salva.'
Write-Host ''

foreach ($c in $campos) {
    $tem = $atuais.ContainsKey($c.id)
    $rotulo = $c.nome + $(if ($tem) { ' [já salva]' } else { '' })
    $seg = Read-Host -AsSecureString $rotulo
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seg)
    try { $txt = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    $txt = $txt.Trim()
    if ($txt -eq '-') { $atuais.Remove($c.id); Write-Host '   apagada' -ForegroundColor Yellow; continue }
    if ($txt) { $atuais[$c.id] = ConvertFrom-SecureString (ConvertTo-SecureString $txt -AsPlainText -Force); Write-Host '   salva' -ForegroundColor Green }
    elseif ($tem) { Write-Host '   mantida' }
    else { Write-Host '   pulada' }
    $txt = $null
}

[IO.File]::WriteAllText($arq, ($atuais | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
Write-Host ''
Write-Host "Pronto. Chaves guardadas em $arq (criptografadas)." -ForegroundColor Cyan
Write-Host 'Abra (ou recarregue) a plataforma: os campos de chave serão preenchidos sozinhos.'
````

---

## 8. Abrir Plataforma.bat

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\Abrir Plataforma.bat`
- Linhas: 12
- Atalho de dois cliques para o servidor.

````bat
@echo off
title Plataforma de decupagem (deixe esta janela aberta)
echo Abrindo a plataforma em http://127.0.0.1:8765/ ...
echo Se o navegador nao abrir sozinho, copie esse endereco no Chrome ou no Edge.
echo Para encerrar, feche esta janela.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0abrir_plataforma.ps1"
if %errorlevel%==2 exit /b 0
echo.
echo A plataforma parou. Se apareceu algum erro acima, mande um print.
pause
````

---

## 9. Salvar Chaves.bat

- Caminho: `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\Salvar Chaves.bat`
- Linhas: 6
- Atalho de dois cliques para salvar as chaves.

````bat
@echo off
title Salvar chaves da plataforma
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0salvar_chaves.ps1"
echo.
pause
````

---

## 10. gerar_video_ct.ps1

- Caminho: `C:\Users\gabri\Claude Cowork\Videos_CT\scripts\gerar_video_ct.ps1`
- Linhas: 387
- GERADOR DO XML (pertence ao chat dos vídeos do CT; a plataforma só fez edições aditivas: motions na V3 e sons em pares estéreo). Fica em Videos_CT\scripts\.

````powershell
# Gera a sequencia de um video CT (FCP XML) a partir de um "plano" JSON, clonando os elementos
# do XML de referencia exportado pelo Premiere (Videos_CT/video_01.xml), que ja foi validado na reimportacao.
# Uso: powershell -File gerar_video_ct.ps1 -Plano <plano.json>
param([Parameter(Mandatory)] [string]$Plano)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content $Plano -Raw -Encoding UTF8 | ConvertFrom-Json
$FPS = 30000.0 / 1001.0
$TPF = 8475667200   # ticks por quadro em 29,97
function Q([double]$seg) { [int][Math]::Round($seg * $FPS) }   # segundos -> quadros da sequencia

function UrlArq([string]$p) {
    $partes = $p.Replace('\', '/').Split('/')
    $drive = $partes[0].Replace(':', '%3a')
    $resto = $partes[1..($partes.Count - 1)] | % { [Uri]::EscapeDataString($_).Replace('%28', '(').Replace('%29', ')') }
    "file://localhost/$drive/" + ($resto -join '/')
}

[xml]$ref = Get-Content $cfg.referenciaXml -Raw -Encoding UTF8
$seq = $ref.SelectSingleNode('/xmeml/sequence')
function Modelo($id) { $n = $ref.SelectSingleNode("//clipitem[@id='$id']").Clone(); foreach ($f in @($n.SelectNodes("filter[effect/effectid='Lumetri']"))) { [void]$n.RemoveChild($f) }; foreach ($t in @($n.SelectNodes('marker|labels|logginginfo|colorinfo'))) { [void]$n.RemoveChild($t) }; $n }
$MOD = @{
    videoCam = Modelo 'clipitem-2'; audioCam = Modelo 'clipitem-117'
    transV = Modelo 'clipitem-19'; transA = Modelo 'clipitem-137'
    vinFinal = Modelo 'clipitem-14'; musica = Modelo 'clipitem-135'
    broll = Modelo 'clipitem-21'; imagem = Modelo 'clipitem-24'
}
$arqModeloImagem = $ref.SelectSingleNode("//file[@id='file-12'][pathurl]").Clone()   # imagem parada (Ilustra_01.jpeg)
$transMusica = $ref.SelectSingleNode("//sequence/media/audio/track[3]/transitionitem").Clone()
$transVideo = $ref.SelectSingleNode("//sequence/media/video/track/transitionitem[effect/effectid='Cross Dissolve']").Clone()
function Transicao($modelo, [int]$st, [int]$en, [string]$alin, [int64]$cut) { $t = $modelo.Clone(); SetT $t 'start' $st; SetT $t 'end' $en; SetT $t 'alignment' $alin; SetT $t 'cutPointTicks' $cut; if ($t.SelectSingleNode('pproTicksIn')) { SetT $t 'pproTicksIn' ([int64]$st * $TPF); SetT $t 'pproTicksOut' ([int64]$en * $TPF) }; $t }
$arqModeloVideo = $ref.SelectSingleNode("//file[@id='file-9']").Clone()   # minivideo (so video)
$arqModeloCam = $ref.SelectSingleNode("//file[@id='file-1'][pathurl]").Clone()   # camera (video + audio)

function SetT($n, $tag, $v) { $e = $n.SelectSingleNode($tag); if (-not $e) { $e = $n.OwnerDocument.CreateElement($tag); [void]$n.AppendChild($e) }; $e.InnerText = [string]$v }

# ---------- arquivos ----------
$arquivos = @{}; $nArq = 0
function Arquivo([string]$caminho, [hashtable]$info, $modeloFile) {
    if ($arquivos.ContainsKey($caminho)) { return @{ id = $arquivos[$caminho]; novo = $false } }
    # "permitirOffline" (plataforma de decupagem): a midia que nao foi achada no PC entra offline e o Premiere pede para localizar
    if (-not (Test-Path -LiteralPath $caminho) -and -not $cfg.permitirOffline) { throw "Arquivo nao existe: $caminho" }
    $script:nArq++; $id = "file-$script:nArq"; $arquivos[$caminho] = $id
    return @{ id = $id; novo = $true; modelo = $modeloFile; info = $info; caminho = $caminho }
}
function PreencheFile($clip, $a) {
    $old = $clip.SelectSingleNode('file')
    if (-not $a.novo) { $nf = $ref.CreateElement('file'); $nf.SetAttribute('id', $a.id); [void]$clip.ReplaceChild($nf, $old); return }
    $f = if ($a.modelo) { $a.modelo.Clone() } else { $old.Clone() }
    $f.SetAttribute('id', $a.id)
    SetT $f 'name' ([IO.Path]::GetFileName($a.caminho))
    SetT $f 'pathurl' (UrlArq $a.caminho)
    if ($a.info) {
        $i = $a.info
        foreach ($r in @($f.SelectNodes('.//rate'))) { SetT $r 'timebase' $i.tb; SetT $r 'ntsc' $i.ntsc }
        SetT $f 'duration' $i.durQ
        $tc = $f.SelectSingleNode('timecode'); if ($tc) { SetT $tc 'string' $(if ($i.ntsc -eq 'TRUE') { '00;00;00;00' } else { '00:00:00:00' }); SetT $tc 'frame' 0; SetT $tc 'displayformat' $(if ($i.ntsc -eq 'TRUE') { 'DF' } else { 'NDF' }) }
        $sc = $f.SelectSingleNode('media/video/samplecharacteristics'); if ($sc) { SetT $sc 'width' $i.w; SetT $sc 'height' $i.h }
    }
    [void]$clip.ReplaceChild($f, $old)
}
function InfoVideo([double]$durSeg, [double]$fps, [int]$w, [int]$h) {
    $tb = [int][Math]::Round($fps); $ntsc = if ([Math]::Abs($fps - $tb) -gt 0.01) { 'TRUE' } else { 'FALSE' }
    @{ tb = $tb; ntsc = $ntsc; durQ = [int][Math]::Floor($durSeg * $fps); w = $w; h = $h }
}

# ---------- limpa faixas da referencia ----------
$vTracks = @($seq.SelectNodes('media/video/track')); $aTracks = @($seq.SelectNodes('media/audio/track'))
foreach ($t in $vTracks + $aTracks) { foreach ($c in @($t.SelectNodes('clipitem|transitionitem|generatoritem'))) { [void]$t.RemoveChild($c) } }
# usa V1..V4 e A1..A6 da referencia (mesmos atributos); remove o resto
for ($i = $vTracks.Count - 1; $i -ge 4; $i--) { [void]$vTracks[$i].ParentNode.RemoveChild($vTracks[$i]) }
foreach ($mk in @($seq.SelectNodes('marker'))) { [void]$seq.RemoveChild($mk) }
$VT = @($seq.SelectNodes('media/video/track')); $AT = @($seq.SelectNodes('media/audio/track'))
function Insere($track, $node) { $en = $track.SelectSingleNode('enabled'); if ($en) { [void]$track.InsertBefore($node, $en) } else { [void]$track.AppendChild($node) } }

$cid = 0
function NovoId { $script:cid++; "clipitem-$script:cid" }
function Link($clip, $ref, $mt, $ti, $ci, $grp) {
    $l = $clip.OwnerDocument.CreateElement('link')
    foreach ($kv in @(@('linkclipref', $ref), @('mediatype', $mt), @('trackindex', $ti), @('clipindex', $ci))) { $e = $clip.OwnerDocument.CreateElement($kv[0]); $e.InnerText = [string]$kv[1]; [void]$l.AppendChild($e) }
    if ($grp) { $e = $clip.OwnerDocument.CreateElement('groupindex'); $e.InnerText = '1'; [void]$l.AppendChild($e) }
    [void]$clip.AppendChild($l)
}
function Base($n, $id, $nome, $durQ, $st, $en, $in, $out) {
    $n.SetAttribute('id', $id); SetT $n 'name' $nome; SetT $n 'duration' $durQ
    SetT $n 'start' $st; SetT $n 'end' $en; SetT $n 'in' $in; SetT $n 'out' $out
    SetT $n 'pproTicksIn' ([int64]$in * $TPF); SetT $n 'pproTicksOut' ([int64]$out * $TPF)
    foreach ($l in @($n.SelectNodes('link'))) { [void]$n.RemoveChild($l) }
    $mc = $n.SelectSingleNode('masterclipid'); if ($mc) { $mc.InnerText = "masterclip-$nome" }
}
function Movimento($n, $escala, $cx, $cy) {
    $e = $n.SelectSingleNode("filter/effect[effectid='basic']"); if (-not $e) { return }
    $e.SelectSingleNode("parameter[parameterid='scale']/value").InnerText = [string]$escala
    $c = $e.SelectSingleNode("parameter[parameterid='center']/value"); $c.SelectSingleNode('horiz').InnerText = [string]$cx; $c.SelectSingleNode('vert').InnerText = [string]$cy
}
function Nivel($n, [double]$v, $kfs) {
    $p = $n.SelectSingleNode("filter/effect[effectid='audiolevels']/parameter[parameterid='level']")
    foreach ($k in @($p.SelectNodes('keyframe'))) { [void]$p.RemoveChild($k) }
    $p.SelectSingleNode('value').InnerText = [string]$v
    foreach ($k in $kfs) { $kf = $n.OwnerDocument.CreateElement('keyframe'); $w = $n.OwnerDocument.CreateElement('when'); $w.InnerText = [string]$k[0]; $vv = $n.OwnerDocument.CreateElement('value'); $vv.InnerText = [string]$k[1]; [void]$kf.AppendChild($w); [void]$kf.AppendChild($vv); [void]$p.AppendChild($kf) }
}
$relatorio = New-Object System.Collections.ArrayList
function Rel($s) { [void]$relatorio.Add($s) }
function TC([double]$seg) { $t = [TimeSpan]::FromSeconds($seg); '{0:00}:{1:00}.{2:000}' -f [int][Math]::Floor($t.TotalMinutes), $t.Seconds, $t.Milliseconds }

$LUMETRI = $null
$arqLum = if ($cfg.lumetri) { $cfg.lumetri } else { Join-Path $PSScriptRoot 'lumetri_padrao.xml' }
if (-not $cfg.semLumetri -and (Test-Path -LiteralPath $arqLum)) { [xml]$lx = Get-Content -LiteralPath $arqLum -Raw -Encoding UTF8; $LUMETRI = $lx.DocumentElement }

# enquadramento da decupagem ("decupagemXml" no plano; se nao vier, procura sequencias/video_NN.xml ao lado do XML de saida).
# "enquadramentoPadrao": true no plano ignora a decupagem e usa escala/centro do bloco camera.
$MOVDEC = $null
$arqDec = $cfg.decupagemXml
if (-not $arqDec) { $nn = [regex]::Match([IO.Path]::GetFileName($cfg.saidaXml), '^(video_\d+)').Groups[1].Value; if ($nn) { $cand = Join-Path (Split-Path $cfg.saidaXml) ($nn + '.xml'); if (Test-Path -LiteralPath $cand) { $arqDec = $cand } } }
if ($arqDec -and -not $cfg.enquadramentoPadrao -and (Test-Path -LiteralPath $arqDec)) {
    [xml]$dx = Get-Content -LiteralPath $arqDec -Raw -Encoding UTF8
    $MOVDEC = @(foreach ($dc in $dx.SelectNodes('//sequence/media/video/track[1]/clipitem')) {
        $be = $dc.SelectSingleNode("filter/effect[effectid='basic']"); if (-not $be) { continue }
        $cv = $be.SelectSingleNode("parameter[parameterid='center']/value")
        [pscustomobject]@{ escala = $be.SelectSingleNode("parameter[parameterid='scale']/value").InnerText; cx = $cv.SelectSingleNode('horiz').InnerText; cy = $cv.SelectSingleNode('vert').InnerText } })
    if ($MOVDEC.Count) { Rel ("Enquadramento da decupagem ({0}): {1} cortes, escala {2}, centro {3},{4}" -f [IO.Path]::GetFileName($arqDec), $MOVDEC.Count, $MOVDEC[0].escala, $MOVDEC[0].cx, $MOVDEC[0].cy) } else { $MOVDEC = $null }
}

# ---------- 1) apresentador (V1 + A1/A2) ----------
$off = [double]$cfg.inicioConteudo
$cam = $cfg.camera
$camInfo = InfoVideo $cam.duracao 29.97 $cam.largura $cam.altura
$camDurQ = [int][Math]::Floor($cam.duracao * $FPS)
$ci = 0; $fimConteudoQ = 0
foreach ($c in $cfg.cortes) {
    $ci++
    # video gravado em partes (plataforma de decupagem, 02/12/2026): cada corte diz de qual arquivo ("camera" = indice em "cameras")
    $camC = $cam; $camInfoC = $camInfo; $camDurQC = $camDurQ
    if ($cfg.cameras -and $c.PSObject.Properties['camera'] -and $null -ne $c.camera) {
        $camC = @($cfg.cameras)[[int]$c.camera]
        $camInfoC = InfoVideo $camC.duracao 29.97 $camC.largura $camC.altura
        $camDurQC = [int][Math]::Floor($camC.duracao * $FPS)
    }
    $st = Q ($off + $c.seqInicio); $en = Q ($off + $c.seqFim)
    $in = Q $c.origemInicio; $out = $in + ($en - $st)
    $idV = NovoId; $idA1 = NovoId; $idA2 = NovoId
    $v = $MOD.videoCam.Clone(); Base $v $idV $camC.nome $camDurQC $st $en $in $out
    $a = Arquivo $camC.caminho $camInfoC $arqModeloCam; PreencheFile $v $a
    # audio da camera (02/12/2026, pedido do usuario): igual ao arquivo original arrastado no Premiere = UM clipe estereo (L+R).
    # O arquivo e descrito como a trilha (channelcount 2, sem <layout>/<audiochannel> "left"): com o "left" o Premiere mostrava "Ch. L (1)".
    $modoAudio = if ($cam.audioDuasFaixas) { 'duas' } elseif ($cam.audioMono) { 'mono' } else { 'estereo' }
    if ($a.novo) { $f = $v.SelectSingleNode('file'); $au = $f.SelectSingleNode('media/audio'); if ($au) { SetT $au 'channelcount' 2; if ($modoAudio -eq 'estereo') { foreach ($x in @($au.SelectNodes('layout|audiochannel'))) { [void]$au.RemoveChild($x) } } } }
    Movimento $v $camC.escala $camC.centroX $camC.centroY
    # 02/12/2026: o enquadramento vem pronto da decupagem -> copia escala/posicao do corte correspondente do XML da decupagem
    if ($MOVDEC) { $md = if ($ci -le $MOVDEC.Count) { $MOVDEC[$ci - 1] } else { $MOVDEC[0] }; Movimento $v $md.escala $md.cx $md.cy }
    # Lumetri padrao do usuario (01/12/2026, PPP_GR2 video_01_v9) em todos os cortes da camera. "semLumetri": true no plano desliga.
    if ($LUMETRI) { $fl = $ref.ImportNode($LUMETRI, $true); $ult = @($v.SelectNodes('filter'))[-1]; if ($ult) { [void]$v.InsertAfter($fl, $ult) } else { [void]$v.AppendChild($fl) } }
    $a1 = $MOD.audioCam.Clone(); Base $a1 $idA1 $camC.nome $camDurQC $st $en $in $out; PreencheFile $a1 (Arquivo $camC.caminho $camInfoC $null); $a1.SelectSingleNode('sourcetrack/trackindex').InnerText = '1'
    # Padrao (19/11/2026): os 2 canais do arquivo sao iguais (narracao mono). Vao como UM clipe estereo numa faixa so (A1):
    # par "explodido" igual ao da trilha (totalExplodedTrackCount 2), que o Premiere junta numa faixa estereo.
    #  - 2 faixas mono (modo antigo) somavam +6 dB e passavam do Hard Limiter de -3 dB;
    #  - 1 clipe mono na faixa estereo ficava com pico em -6 dB (pan central -3 dB).
    # Com L=canal 1 e R=canal 2 o limiter de cada canal trava o master em -3 dB. "audioDuasFaixas": true volta ao modo antigo.
    # v4 (19/11/2026, pedido do usuario): a voz segue MONO como no arquivo -> so o canal 1, na A1 (1 clipe "Ch. L (1)").
    # O Premiere poe o mono no centro com -3 dB, entao o clipe leva Volume +3 dB (o Volume fixo vem depois dos efeitos,
    # inclusive do Hard Limiter de -3 dB): o pico no master fica em -3 dB. Modos antigos: "audioEstereo" (v3) e "audioDuasFaixas" (v1).
    # (modo definido acima: estereo e o padrao desde 02/12/2026; "audioMono": true volta ao canal 1 + 3 dB)
    if ($modoAudio -eq 'mono') {
        $ganho = if ($cam.PSObject.Properties['ganhoMonoDb']) { [double]$cam.ganhoMonoDb } else { 3.0 }
        Nivel $a1 ([Math]::Pow(10, $ganho / 20)) $null
        foreach ($n in @($v, $a1)) { Link $n $idV 'video' 1 $ci $false; Link $n $idA1 'audio' 1 $ci $true }
        Insere $VT[0] $v; Insere $AT[0] $a1
    } else {
        $a2 = $MOD.audioCam.Clone(); Base $a2 $idA2 $camC.nome $camDurQC $st $en $in $out; PreencheFile $a2 (Arquivo $camC.caminho $camInfoC $null); $a2.SelectSingleNode('sourcetrack/trackindex').InnerText = '2'
        if ($modoAudio -eq 'estereo') { foreach ($n in @($a1, $a2)) { $n.SetAttribute('premiereChannelType', 'stereo') } }
        foreach ($n in @($v, $a1, $a2)) { Link $n $idV 'video' 1 $ci $false; Link $n $idA1 'audio' 1 $ci $true; Link $n $idA2 'audio' 2 $ci $true }
        Insere $VT[0] $v; Insere $AT[0] $a1; Insere $AT[1] $a2
    }
    $fimConteudoQ = $en
}
if ($modoAudio -eq 'estereo') {
    # A1/A2 viram o par L/R de uma faixa estereo (como a trilha em A3/A4): no Premiere fica voz em A1, trilha em A2, transicao em A3
    for ($k = 0; $k -lt 2; $k++) { $AT[$k].SetAttribute('currentExplodedTrackIndex', [string]$k); $AT[$k].SetAttribute('totalExplodedTrackCount', '2') }
}
# Visualizacao da timeline como o usuario usa (print de 19/11/2026): V1 um pouco aberta; voz (A1) e trilha (A2) abertas e altas,
# com a forma de onda e os keyframes da trilha visiveis; o resto fechado.
# 01/12/2026: o usuario prefere todas as faixas estreitas (fechadas), para ver de uma vez se tudo entrou
# faixas de video vazias ate V10 (caixa + textos do painel), ja estreitas: as que o painel criaria pelo QE vinham altas
# 02/12/2026: so as faixas necessarias (o usuario pediu para nao sobrar faixa vazia). Le o _graficos.json de mesmo nome:
# maior faixaVideo + 1 texto por frase de cada caixa com "revelar". Sem graficos: ate a V5.
$nV = 5
if ($cfg.faixasVideo) { $nV = [int]$cfg.faixasVideo } else {
    $arqG = $cfg.saidaXml -replace '\.xml$', '_graficos.json'
    if (Test-Path -LiteralPath $arqG) {
        $gj = Get-Content -LiteralPath $arqG -Raw -Encoding UTF8 | ConvertFrom-Json
        foreach ($gx in $gj.graficos) {
            $fv = [int]$gx.faixaVideo; if ($fv -gt $nV) { $nV = $fv }
            if ($gx.revelar) {
                $nf = 0; $antL = ''
                foreach ($ln in (([string]$gx.textos.Textao) -split "`n")) { $ln = $ln.Trim(); if (-not $ln) { continue }; if ($nf -eq 0 -or $ln -cmatch '^[A-Z0-9\u00C0-\u00DE]' -or $antL -match '[.!?;]$') { $nf++ }; $antL = $ln }
                if ($fv + $nf -gt $nV) { $nV = $fv + $nf }
            }
        }
    }
}
for ($k = $VT.Count; $k -lt $nV; $k++) { $nt = $VT[3].Clone(); foreach ($c in @($nt.SelectNodes('clipitem|transitionitem|generatoritem'))) { [void]$nt.RemoveChild($c) }; [void]$VT[3].ParentNode.InsertAfter($nt, @($VT[3].ParentNode.SelectNodes('track'))[-1]) }
$VTall = @($seq.SelectNodes('media/video/track'))
foreach ($tr in @($VTall) + @($AT)) { $tr.SetAttribute('TL.SQTrackExpanded', '0'); $tr.SetAttribute('TL.SQTrackExpandedHeight', '25') }

$fimConteudo = $fimConteudoQ / $FPS
Rel ("Apresentador: {0} cortes, de {1} a {2}" -f $ci, (TC $off), (TC $fimConteudo))

# ---------- 2) B-roll (V2) ----------
# "caixaDestaque": true (ilustra marcada no roteiro como "caixa destaque"; padrao do usuario na PPP_GR2 video_04, 01/12/2026):
#   V2 = fundo (template_ct/fundo_caixa_destaque.ai, Scale 126; o Horizontal Flip e posto pelo painel)
#   V3 = a ilustra inteira, sem cortar: Scale = min(1764/largura, 900/altura) (ilustra_01 1176x557 -> 150); a posicao
#        (y 0.4324) e o zoom suave (In 100->105 alem do fim) sao postos pelo painel. Fica o calculo inteiro (o plano define o fim).
$FUNDO_CD = if ($cfg.fundoCaixaDestaque) { $cfg.fundoCaixaDestaque } else { 'C:/Users/gabri/Claude Cowork/Videos_CT/template_ct/fundo_caixa_destaque.ai' }
function NovoBroll($b, $trk, $escala) {
    $st = Q $b.inicio; $en = Q $b.fim
    $durQ = if ($b.duracao) { [int][Math]::Floor($b.duracao * $FPS) } else { 999999 }
    if ($en - $st -gt $durQ) { $en = $st + $durQ; Rel ("  AVISO {0}: arquivo mais curto que o trecho, termina em {1}" -f $b.nome, (TC ($en / $FPS))) }
    $ehImagem = ([IO.Path]::GetExtension($b.caminho) -match '^\.(jpe?g|png|psd|ai|tiff?|bmp)$')
    if ($ehImagem) {
        # imagem parada: copia o clipe de imagem do export (clipitem-24): rate 24/FALSE, in 86400, duracao 1036800
        $en = $st + (Q ($b.fim - $b.inicio))
        $n = $MOD.imagem.Clone(); Base $n (NovoId) $b.nome 1036800 $st $en 86400 (86400 + [int][Math]::Round(($en - $st) / $FPS * 24))
        SetT $n 'pproTicksIn' ([int64]86400 * 10584000000); SetT $n 'pproTicksOut' ([int64]$n.SelectSingleNode('out').InnerText * 10584000000)
        $a = Arquivo $b.caminho $null $arqModeloImagem; PreencheFile $n $a
        if ($a.novo) { $sc = $n.SelectSingleNode('file/media/video/samplecharacteristics'); SetT $sc 'width' $b.largura; SetT $sc 'height' $b.altura }
    } else {
        $n = $MOD.broll.Clone(); Base $n (NovoId) $b.nome $durQ $st $en 0 ($en - $st)
        PreencheFile $n (Arquivo $b.caminho (InfoVideo $b.duracao $b.fps $b.largura $b.altura) $arqModeloVideo)
    }
    if ($null -eq $escala) { $escala = [Math]::Round(100.0 * [Math]::Max(1920.0 / $b.largura, 1080.0 / $b.altura), 2) }   # preenche o quadro (sem faixa preta)
    Movimento $n $escala 0 0
    $dq = [int]$cfg.brollDissolveQuadros
    if ($dq -gt 0) {
        # Cross Dissolve na entrada e na saida: clipe fica com start/end = -1
        Insere $trk (Transicao $transVideo $st ($st + $dq) 'start-black' 0)
        SetT $n 'start' -1; SetT $n 'end' -1
        Insere $trk $n
        Insere $trk (Transicao $transVideo ($en - $dq) $en 'end-black' ([int64]$dq * $TPF))
    } else { Insere $trk $n }
    return @($st, $en)
}
foreach ($b in $cfg.broll) {
    if ($b.caixaDestaque) {
        $fundo = [pscustomobject]@{ nome = 'fundo_caixa_destaque.ai'; caminho = $FUNDO_CD; largura = 1927; altura = 1097; inicio = $b.inicio; fim = $b.fim }
        [void](NovoBroll $fundo $VT[1] 126)
        $esc = if ($b.escala) { $b.escala } else { [Math]::Round(100.0 * [Math]::Min(1764.0 / $b.largura, 900.0 / $b.altura), 1) }
        $r = NovoBroll $b $VT[2] $esc
        Rel ("Caixa destaque {0}: {1} -> {2}  escala {3}, fundo na V2  ({4})" -f $b.nome, (TC ($r[0] / $FPS)), (TC ($r[1] / $FPS)), $esc, $b.nota)
    } else {
        $r = NovoBroll $b $VT[1] $null
        Rel ("B-roll {0}: {1} -> {2}  ({3})" -f $b.nome, (TC ($r[0] / $FPS)), (TC ($r[1] / $FPS)), $b.nota)
    }
}
# motions da plataforma de decupagem (05/12/2026): .mov ProRes 4444 com alfa (1920x1080), na V3, sem dissolve, escala 100
if ($cfg.motions) {
    $dqB = $cfg.brollDissolveQuadros; $cfg.brollDissolveQuadros = 0
    foreach ($m in $cfg.motions) { $r = NovoBroll $m $VT[2] 100; Rel ("Motion {0}: {1} -> {2}  ({3})" -f $m.nome, (TC ($r[0] / $FPS)), (TC ($r[1] / $FPS)), $m.nota) }
    $cfg.brollDissolveQuadros = $dqB
    # efeitos sonoros dos motions (plataforma, 05/12/2026): "som" = WAV estereo 48 kHz que comeca junto com o motion.
    # Vao em faixas estereo proprias depois da ultima (par L/R clonado da A5/A6, modelo de clipe da trilha); se dois sons
    # se sobrepoem, o segundo vai para outro par. Sem "som" nos motions nada muda.
    $pares = @(); $paiA = $AT[0].ParentNode; $si = 0
    foreach ($m in @($cfg.motions | Where-Object { $_.PSObject.Properties['som'] -and $_.som })) {
        $s = $m.som; $st = Q $m.inicio; $durQ = [Math]::Max(1, (Q $s.duracao)); $en = $st + $durQ
        $par = $pares | Where-Object { $_.fim -le $st } | Select-Object -First 1
        if (-not $par) {
            $tr2 = @(); foreach ($k in 4, 5) { $nt = $AT[$k].Clone(); foreach ($c in @($nt.SelectNodes('clipitem|transitionitem|generatoritem'))) { [void]$nt.RemoveChild($c) }; [void]$paiA.InsertAfter($nt, @($paiA.SelectNodes('track'))[-1]); $tr2 += $nt }
            $par = [pscustomobject]@{ L = $tr2[0]; R = $tr2[1]; idx = @($paiA.SelectNodes('track')).Count - 1; fim = 0; n = 0 }; $pares += $par
        }
        $par.n++; $par.fim = $en; $idL = NovoId; $idR = NovoId
        foreach ($lado in 1, 2) {
            $n = $MOD.musica.Clone(); Base $n $(if ($lado -eq 1) { $idL } else { $idR }) $s.nome $durQ $st $en 0 $durQ
            $a = Arquivo $s.caminho @{ tb = 24; ntsc = 'FALSE'; durQ = [int][Math]::Floor($s.duracao * 24) } $null; PreencheFile $n $a
            if ($a.novo) { $sr = $n.SelectSingleNode('file/media/audio/samplecharacteristics/samplerate'); if ($sr) { $sr.InnerText = '48000' } }
            $n.SelectSingleNode('sourcetrack/trackindex').InnerText = [string]$lado
            Nivel $n 1 $null
            Link $n $idL 'audio' $par.idx $par.n $true; Link $n $idR 'audio' ($par.idx + 1) $par.n $true
            Insere $(if ($lado -eq 1) { $par.L } else { $par.R }) $n
        }
        $si++
    }
    if ($si) { Rel ("Efeitos sonoros dos motions: {0} som(ns) em {1} faixa(s) estereo a partir da A{2}" -f $si, $pares.Count, $pares[0].idx) }
}
# "somenteVideo" (plataforma de decupagem, 02/12/2026): so o apresentador cortado e os inserts (B-roll);
# sem transicoes, vinheta final e trilha. O resto do script segue igual para os outros usos.
$somenteVideo = [bool]$cfg.somenteVideo
if ($somenteVideo) { $fimTotalQ = $fimConteudoQ; Rel "Somente video: sem transicoes, vinheta final e trilha" }
else {
# ---------- 3) Transicao_cima (V4 + A5/A6) no inicio e no fim; vinheta_final (V3) ----------
$tr = $cfg.template
$trInfo = @{ tb = 25; ntsc = 'FALSE'; durQ = 79; w = 1920; h = 1080 }
$ti = 0
foreach ($ini in @([double]$tr.transicaoInicio, ($fimConteudo + [double]$tr.transicaoFimOffset))) {
    $ti++
    $st = Q $ini; $en = $st + 94
    $idV = NovoId; $idL = NovoId; $idR = NovoId
    $v = $MOD.transV.Clone(); Base $v $idV 'Transicao_cima' 94 $st $en 0 94; PreencheFile $v (Arquivo $tr.transicaoArquivo $trInfo $null)
    $l = $MOD.transA.Clone(); Base $l $idL 'Transicao_cima' 94 $st $en 0 94; PreencheFile $l (Arquivo $tr.transicaoArquivo $trInfo $null); $l.SelectSingleNode('sourcetrack/trackindex').InnerText = '1'
    $r = $MOD.transA.Clone(); Base $r $idR 'Transicao_cima' 94 $st $en 0 94; PreencheFile $r (Arquivo $tr.transicaoArquivo $trInfo $null); $r.SelectSingleNode('sourcetrack/trackindex').InnerText = '2'
    foreach ($n in @($v, $l, $r)) { Link $n $idV 'video' 4 $ti $false; Link $n $idL 'audio' 5 $ti $true; Link $n $idR 'audio' 6 $ti $true }
    Insere $VT[3] $v; Insere $AT[4] $l; Insere $AT[5] $r
    Rel ("Transicao_cima: {0}" -f (TC ($st / $FPS)))
}
$vfSt = $fimConteudoQ; $vfEn = $vfSt + 150
$n = $MOD.vinFinal.Clone(); Base $n (NovoId) 'vinheta_final.mp4' 150 $vfSt $vfEn 0 150
PreencheFile $n (Arquivo $tr.vinhetaFinalArquivo @{ tb = 30; ntsc = 'TRUE'; durQ = 150; w = 1920; h = 1080 } $null)
Insere $VT[2] $n
Rel ("vinheta_final: {0} -> {1}" -f (TC ($vfSt / $FPS)), (TC ($vfEn / $FPS)))

# ---------- 4) trilha (A3/A4) ----------
$fimTotalQ = $vfEn
$mus = $tr.musica
$musDurQ = [int][Math]::Floor($mus.duracao * $FPS)
# Emenda da trilha como na template_ct: 1o trecho do inicio da musica ate 143,977 s; os seguintes recomecam em 11,979 s da
# musica, com 168,035 s cada; crossfade Constant Power de 30 quadros (centralizado) em cada emenda; fade de saida no fim.
$fadeQ = 65; $xfQ = 30; $meio = 15
$loopIn = Q 11.979; $j1 = Q 143.977; $segLen = Q 168.035
$trechos = @(); $s0 = 0; $i0 = 0
while ($true) {
    $lim = if ($trechos.Count -eq 0) { $j1 } else { $s0 + $segLen }
    if ($fimTotalQ -le $lim) { $trechos += ,@($s0, $fimTotalQ, $i0); break }
    # evita um ultimo trecho curtinho (< 20 s): estica o atual se a musica tiver material suficiente
    $maxLen = $musDurQ - $i0 - $meio - (Q 1)
    if (($fimTotalQ - $lim) -lt (Q 20) -and ($fimTotalQ - $s0) -le $maxLen) { $trechos += ,@($s0, $fimTotalQ, $i0); break }
    $trechos += ,@($s0, $lim, $i0); $s0 = $lim; $i0 = $loopIn
}
foreach ($tq in $trechos) { if ($tq[2] + ($tq[1] - $tq[0]) + $meio -gt $musDurQ) { throw "Trecho da trilha passa do fim do arquivo" } }
$nT = $trechos.Count
for ($k = 0; $k -lt $nT; $k++) {
    $S = $trechos[$k][0]; $E = $trechos[$k][1]; $I = $trechos[$k][2]
    $primeiro = ($k -eq 0); $ultimo = ($k -eq $nT - 1)
    $inQ = if ($primeiro) { $I } else { $I - $meio }
    $outQ = $I + ($E - $S) + $(if ($ultimo) { 0 } else { $meio })
    $stQ = if ($primeiro) { $S } else { -1 }
    # keyframes em tempo da midia (when = quadro da musica, como no export do Premiere)
    $kfs = @()
    if ($primeiro) { $kfs += ,@((Q $mus.abaixaInicio), 1); $kfs += ,@((Q $mus.abaixaFim), $mus.nivelFala) }
    if ($ultimo) { $kfs += ,@(($I + ($vfSt - 22 - $S)), $mus.nivelFala); $kfs += ,@(($I + ($vfSt - 9 - $S)), $mus.nivelFinal) }
    $v0 = if ($primeiro) { 1 } else { $mus.nivelFala }
    $idL = NovoId; $idR = NovoId
    foreach ($lado in 1, 2) {
        $n = $MOD.musica.Clone(); Base $n $(if ($lado -eq 1) { $idL } else { $idR }) ([IO.Path]::GetFileName($mus.arquivo)) $musDurQ $stQ -1 $inQ $outQ
        PreencheFile $n (Arquivo $mus.arquivo @{ tb = 24; ntsc = 'FALSE'; durQ = [int][Math]::Floor($mus.duracao * 24) } $null)
        $n.SelectSingleNode('sourcetrack/trackindex').InnerText = [string]$lado
        Nivel $n $v0 $kfs
        Link $n $idL 'audio' 3 ($k + 1) $true; Link $n $idR 'audio' 4 ($k + 1) $true
        if (-not $primeiro) { Insere $AT[1 + $lado] (Transicao $transMusica ($S - $meio) ($S + $meio) 'center' ([int64]$meio * $TPF)) }
        Insere $AT[1 + $lado] $n
        if ($ultimo) { Insere $AT[1 + $lado] (Transicao $transMusica ($fimTotalQ - $fadeQ) $fimTotalQ 'end-black' ([int64]$fadeQ * $TPF)) }
    }
}
if ($nT -gt 1) { Rel ("Trilha emendada em {0} trechos (emendas em {1})" -f $nT, (($trechos | select -Skip 1 | % { TC ($_[0] / $FPS) }) -join ', ')) }Rel ("Trilha: 0 -> {0}, abaixa em {1}-{2}, sobe no fim, fade de saida" -f (TC ($fimTotalQ / $FPS)), (TC $mus.abaixaInicio), (TC $mus.abaixaFim))
}

# voz mono: a A2 da referencia fica vazia -> sai do XML, para a trilha subir para a A2 e a transicao para a A3 (como o usuario arrumou).
# Os <link> apontam para o numero da faixa, entao as faixas de audio depois dela descem 1.
if ($modoAudio -eq 'mono' -and $AT[1].SelectNodes('clipitem').Count -eq 0) {
    [void]$AT[1].ParentNode.RemoveChild($AT[1])
    foreach ($l in $ref.SelectNodes("//sequence//link[mediatype='audio']")) { $t = $l.SelectSingleNode('trackindex'); if ([int]$t.InnerText -gt 2) { $t.InnerText = [string]([int]$t.InnerText - 1) } }
    Rel "Voz mono na A1 com Volume +$ganho dB (pico no master = limiter); trilha na A2, transicao na A3"
}

# ---------- cabecalho da sequencia ----------
SetT $seq 'name' $cfg.nome
SetT $seq 'uuid' ([guid]::NewGuid().ToString())
SetT $seq 'duration' $fimTotalQ
$seq.SetAttribute('MZ.EditLine', '0')
# 02/12/2026: divisoria video/audio mais alta (o usuario quer a timeline 'mais pra cima'; a referencia vinha com 0.74)
$seq.SetAttribute('TL.SQAVDividerPosition', $(if ($cfg.divisoriaTimeline) { [string]$cfg.divisoriaTimeline } else { '0.5' }))

# ---------- grava ----------
$saida = $cfg.saidaXml
New-Item -ItemType Directory -Force (Split-Path $saida) | Out-Null
$st = New-Object Xml.XmlWriterSettings; $st.Indent = $true; $st.IndentChars = "`t"; $st.Encoding = New-Object Text.UTF8Encoding($false)
$w = [Xml.XmlWriter]::Create($saida, $st); $ref.Save($w); $w.Close()
# cabecalho igual ao export do Premiere
$txt = [IO.File]::ReadAllText($saida).Replace('<!DOCTYPE xmeml []>', '<!DOCTYPE xmeml>').Replace('<?xml version="1.0" encoding="utf-8"?>', '<?xml version="1.0" encoding="UTF-8"?>')
[IO.File]::WriteAllText($saida, $txt, (New-Object Text.UTF8Encoding($false)))
# confere caminhos
[xml]$chk = Get-Content $saida -Raw -Encoding UTF8
$falta = @($chk.SelectNodes('//pathurl') | % { [Uri]::UnescapeDataString(($_.InnerText -replace '^file://localhost/', '')) } | ? { -not (Test-Path -LiteralPath $_) })
Rel ("XML: {0}  ({1} clipes, {2} arquivos; caminhos faltando: {3})" -f $saida, $chk.SelectNodes('//clipitem').Count, $arquivos.Count, $falta.Count)
foreach ($x in $falta) { Rel "  FALTA: $x" }
$relatorio | Out-File ($saida -replace '\.xml$', '_relatorio.txt') -Encoding utf8
$relatorio
````

