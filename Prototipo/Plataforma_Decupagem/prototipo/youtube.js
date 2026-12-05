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
