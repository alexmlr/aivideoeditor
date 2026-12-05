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
