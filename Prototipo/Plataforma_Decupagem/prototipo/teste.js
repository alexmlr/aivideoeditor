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
