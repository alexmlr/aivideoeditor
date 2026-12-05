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
