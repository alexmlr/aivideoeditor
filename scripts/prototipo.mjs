// Carrega funções ORIGINAIS do protótipo (Prototipo/.../index.html) para rodar no Node, sem alterar o código delas.
// Serve para gerar gabaritos: a versão TypeScript precisa produzir exatamente o mesmo resultado.
import { readFileSync } from 'node:fs'

const HTML = new URL('../Prototipo/Plataforma_Decupagem/prototipo/index.html', import.meta.url)

/** Recorta `function nome(...){...}` contando chaves (as funções extraídas não têm chaves dentro de strings). */
export function extrairFuncao(fonte, nome) {
  const ini = fonte.search(new RegExp(`(^|\\n)(async )?function ${nome}\\(`))
  if (ini < 0) throw new Error(`função ${nome} não encontrada no protótipo`)
  const abre = fonte.indexOf('{', fonte.indexOf(')', ini))
  let nivel = 0
  for (let i = abre; i < fonte.length; i++) {
    if (fonte[i] === '{') nivel++
    else if (fonte[i] === '}' && --nivel === 0) return fonte.slice(ini, i + 1).trim()
  }
  throw new Error(`chaves desbalanceadas em ${nome}`)
}

/** Extrai a linha inteira de `const NOME=...;` (até o fim da linha). */
function extrairLinha(fonte, nome) {
  const m = fonte.match(new RegExp(`(^|\n)(const ${nome}=[^\n]*)`))
  if (!m) throw new Error(`constante ${nome} não encontrada no protótipo`)
  return m[2]
}

/** Extrai o valor de `const NOME=valor;` (só números). */
function extrairConst(fonte, nome) {
  const m = fonte.match(new RegExp(`const ${nome}=([0-9.]+);`))
  if (!m) throw new Error(`constante ${nome} não encontrada no protótipo`)
  return Number(m[1])
}

const FUNCOES = [
  'segmentar',
  'ordemPartes', 'fonteDe', 'recalcOffsets', 'limitesParte', 'fimTotal', 'gapsEntre',
  'keptGroups', 'rowKeepDur', 'calcRanges', 'emRange', 'src2ed', 'ed2src',
  'montar',
]

export function carregarPrototipo() {
  const fonte = readFileSync(HTML, 'utf8')
  const codigo = `
    let fontes = [], vid = null, items = [], ranges = [], edDur = 0;
    const GAP_PARTES = ${extrairConst(fonte, 'GAP_PARTES')};
    const SEG_VERSAO = ${extrairConst(fonte, 'SEG_VERSAO')};
    const RESPIRO_BASE_INI_F = ${extrairConst(fonte, 'RESPIRO_BASE_INI_F')};
    function preposicionarPartes() {}
    // montar: interruptor de blocos, render e estado da tela viram variáveis simples
    let blocosAuto = true, vinTitle = '', comparacao = null, roteiroUsado = '';
    const $ = () => ({ checked: blocosAuto });
    function render() {}
    ${extrairLinha(fonte, 'R')}
    ${extrairLinha(fonte, 'B')}
    ${FUNCOES.map((n) => extrairFuncao(fonte, n)).join('\n')}
    return {
      definir(estado) {
        if ('fontes' in estado) fontes = estado.fontes;
        if ('vid' in estado) vid = estado.vid;
        if ('items' in estado) items = estado.items;
        if ('blocosAuto' in estado) blocosAuto = estado.blocosAuto;
        if ('vinTitle' in estado) vinTitle = estado.vinTitle;
      },
      get ranges() { return ranges; },
      get edDur() { return edDur; },
      get fontes() { return fontes; },
      get items() { return items; },
      get vinTitle() { return vinTitle; },
      get comparacao() { return comparacao; },
      get roteiroUsado() { return roteiroUsado; },
      ${FUNCOES.join(', ')}
    };`
  return new Function(codigo)()
}

const FUNCOES_CORTES = ['textoDe', 'setWord', 'quebrarFala', 'juntarFalas', 'removidoEntre', 'aplicarOrdem', 'inicioFala']

/**
 * Funções da etapa Cortes. Elas mexem na tela (render, it.el, tocar): aqui a tela vira objetos vazios,
 * e o que interessa é o estado do roteiro e das partes depois de cada edição.
 */
export function carregarCortes() {
  const fonte = readFileSync(HTML, 'utf8')
  const codigo = `
    let fontes = [], vid = null, items = [], ranges = [], edDur = 0, quebraRow = null, dragRow = null;
    const GAP_PARTES = ${extrairConst(fonte, 'GAP_PARTES')};
    const RESPIRO_BASE_INI_F = ${extrairConst(fonte, 'RESPIRO_BASE_INI_F')};
    function preposicionarPartes() {}
    function render() {} function renderPartes() {} function times() {} function tocarDe() {}
    function videoPrincipal() { return null; }
    ${extrairLinha(fonte, 'B')}
    ${['ordemPartes', 'recalcOffsets', 'limitesParte', 'keptGroups', 'calcRanges', ...FUNCOES_CORTES].map((n) => extrairFuncao(fonte, n)).join('\n')}
    return {
      definir(estado) {
        if ('fontes' in estado) fontes = estado.fontes;
        if ('vid' in estado) vid = estado.vid;
        if ('items' in estado) items = estado.items;
      },
      get ranges() { return ranges; },
      get fontes() { return fontes; },
      get items() { return items; },
      calcRanges, ${FUNCOES_CORTES.join(', ')}
    };`
  return new Function(codigo)()
}

const MOTION_JS = new URL('../Prototipo/Plataforma_Decupagem/prototipo/motion.js', import.meta.url)
const YOUTUBE_JS = new URL('../Prototipo/Plataforma_Decupagem/prototipo/youtube.js', import.meta.url)

/**
 * Funções da etapa Inserts. pixHits roda com um fetch falso (as respostas do Pixabay vêm de `respostas`, por termo) e
 * insArrasta com eventos de ponteiro falsos numa faixa de 1000 px: o que interessa é o it.v.ini/fim no fim do arraste.
 */
export function carregarInserts() {
  const fonte = readFileSync(HTML, 'utf8')
  const yt = readFileSync(YOUTUBE_JS, 'utf8')
  const codigo = `
    let fontes = [], vid = null, items = [], ranges = [], edDur = 0, insSelLane = null, respostas = {}, pedidos = [];
    const keyVals = { pixabay: 'chave' };
    const GAP_PARTES = ${extrairConst(fonte, 'GAP_PARTES')};
    const RESPIRO_BASE_INI_F = ${extrairConst(fonte, 'RESPIRO_BASE_INI_F')};
    ${extrairLinha(fonte, 'STOP_PT')}
    async function fetch(u) {
      const q = new URL(u).searchParams.get('q'); pedidos.push(q);
      return { ok: true, json: async () => ({ hits: respostas[q] || [] }) };
    }
    let ouvintes = {};
    function addEventListener(t, f) { ouvintes[t] = f; }
    function removeEventListener(t) { delete ouvintes[t]; }
    function preposicionarPartes() {} function insIr() {} function times() {} function vcell() {} function fmtT() { return ''; } function insRotulo() { return ''; }
    ${['limitesParte', 'keptGroups', 'calcRanges', 'src2ed', 'ed2src', 'selRange', 'insRange', 'selTexto', 'termoBusca',
      'textoMantido', 'insFaixas', 'insArrasta', 'pixHits'].map((n) => extrairFuncao(fonte, n)).join('\n')}
    ${['ytDurSeg', 'ytFmt', 'ytLerTempo'].map((n) => extrairFuncao(yt, n)).join('\n')}
    /** Arrasta o insert da fala it: lado 'm' (mover), 'e' (começo) ou 'd' (fim), de x0 a x1 (px numa faixa de 1000). */
    function arrastar(it, lado, x0, x1) {
      const el = { style: {}, classList: { add() {}, remove() {} } };
      const ln = { getBoundingClientRect: () => ({ left: 0, width: 1000 }) };
      ouvintes = {};
      insArrasta({ clientX: x0 }, it, el, ln, lado);
      if (ouvintes.pointermove) ouvintes.pointermove({ clientX: x1 });
      if (ouvintes.pointerup) ouvintes.pointerup();
    }
    return {
      definir(estado) {
        if ('fontes' in estado) fontes = estado.fontes;
        if ('vid' in estado) vid = estado.vid;
        if ('items' in estado) items = estado.items;
        if ('respostas' in estado) { respostas = estado.respostas; pedidos = []; }
      },
      get ranges() { return ranges; },
      get edDur() { return edDur; },
      get pedidos() { return pedidos; },
      calcRanges, selRange, insRange, selTexto, termoBusca, textoMantido, insFaixas, pixHits, arrastar,
      ytDurSeg, ytFmt, ytLerTempo
    };`
  return new Function(codigo)()
}

/**
 * Funções da etapa Validação (comparação com o roteiro) e da legenda do preview (motion.js).
 * A legenda usa só as falas que estão na tela (it.el): o gerador marca as falas com `el`.
 */
export function carregarValidacao() {
  const fonte = readFileSync(HTML, 'utf8')
  const motion = readFileSync(MOTION_JS, 'utf8')
  const codigo = `
    let items = [], comparacao = null;
    const MO_LEG_LIN = ${extrairConst(motion, 'MO_LEG_LIN')};
    ${['normTok', 'acharTrecho', 'avaliarComparacao'].map((n) => extrairFuncao(fonte, n)).join('\n')}
    ${['moFalas', 'moLegLinhas', 'moLegMontar'].map((n) => extrairFuncao(motion, n)).join('\n')}
    return {
      definir(estado) {
        if ('items' in estado) items = estado.items;
        if ('comparacao' in estado) comparacao = estado.comparacao;
      },
      normTok, acharTrecho, avaliarComparacao, moLegLinhas, moLegMontar
    };`
  return new Function(codigo)()
}

/** Extrai `const NOME={...};` contando chaves (objetos de várias linhas, como MO_TPL). */
function extrairObjeto(fonte, nome) {
  const ini = fonte.indexOf(`const ${nome}={`)
  if (ini < 0) throw new Error(`objeto ${nome} não encontrado no protótipo`)
  let nivel = 0
  for (let i = fonte.indexOf('{', ini); i < fonte.length; i++) {
    if (fonte[i] === '{') nivel++
    else if (fonte[i] === '}' && --nivel === 0) return fonte.slice(ini, i + 1) + ';'
  }
  throw new Error(`chaves desbalanceadas em ${nome}`)
}

/**
 * Funções da etapa Motion (motion.js). A tela vira objetos falsos; a IA (claudeJSON) devolve `resposta` (null = falha,
 * como sem chave) e o texto enviado a ela fica em `enviado`. O que interessa é o moList depois de cada ação.
 * Os textos genéricos do app novo (sem a marca do protótipo) substituem os do protótipo antes de rodar.
 */
export function carregarMotion() {
  const fonte = readFileSync(HTML, 'utf8')
  let motion = readFileSync(MOTION_JS, 'utf8')
  const troca = (a, b) => {
    if (!motion.includes(a)) throw new Error('texto do protótipo não encontrado: ' + a)
    motion = motion.split(a).join(b)
  }
  troca("{nome:'Nome do docente',cargo:'Docente SENAI',pos:'esq'}", "{nome:'Nome da pessoa',cargo:'Cargo ou função',pos:'esq'}")
  troca("case 'en':return {titulo:'Obrigado!',subtitulo:'Bons estudos'};", "case 'en':return {titulo:'Obrigado!',subtitulo:'Até o próximo vídeo'};")
  const FN = ['moUmaPalavra', 'moBandaDe', 'moTextoDesde', 'moCamposPadrao', 'moCamposNovos', 'moFalas', 'moPrimPalavra', 'moTempoPalavra',
    'moFalaDe', 'moCalcSugs', 'moPedDe', 'moPedInfo', 'moTplAuto', 'moPedDur', 'moCamposDeTexto', 'moGerarIA', 'moAcharTrecho', 'moGerarIAAuto',
    'moArrastaDur']
  const codigo = `
    let fontes = [], vid = null, items = [], ranges = [], edDur = 0;
    let moList = [], moSeq = 0, moSel = null, moIgn = new Set(), moPedFoco = null, resposta = null, enviado = null;
    const moPeds = new Map();
    const GAP_PARTES = ${extrairConst(fonte, 'GAP_PARTES')};
    const RESPIRO_BASE_INI_F = ${extrairConst(fonte, 'RESPIRO_BASE_INI_F')};
    const keyVals = { anthropic: 'chave' };
    const MO_SYS = '', MO_SYS_AUTO = '', MO_SCHEMA = null, MO_SCHEMA_AUTO = null;
    const moMed = null;
    const el = () => ({ dataset: {}, style: {}, textContent: '', disabled: false });
    const $ = () => el();
    const rot = { querySelector: () => null };
    async function claudeJSON(sys, user) { enviado = user; if (resposta == null) throw new Error('sem resposta'); return JSON.parse(JSON.stringify(resposta)); }
    function moBarra() {} function moAtualiza() {} function moIr() {} function moEnt() { return 0; } function moTEstatico() { return 0; }
    function moXfDe() { return undefined; } function preposicionarPartes() {}
    let ouvintes = {};
    function addEventListener(t, f) { ouvintes[t] = f; }
    function removeEventListener(t) { delete ouvintes[t]; }
    ${['MO_NUM', 'MO_DUR_MIN', 'MO_CAMPOS_IA', 'moFmt', 'moNorm'].map((n) => extrairLinha(motion, n)).join('\n')}
    ${extrairObjeto(motion, 'MO_TPL')}
    ${['limitesParte', 'keptGroups', 'calcRanges', 'src2ed', 'ed2src', 'textoMantido'].map((n) => extrairFuncao(fonte, n)).join('\n')}
    ${FN.map((n) => extrairFuncao(motion, n)).join('\n')}
    /** Arrasta a alça (lado 'e' ou 'd') do motion m de x0 até x1 (px numa faixa de 1000). */
    function arrastar(m, lado, x1) {
      const b = { style: {}, title: '', firstChild: null, classList: { add() {}, remove() {} } };
      const ln = { getBoundingClientRect: () => ({ left: 0, width: 1000 }) };
      ouvintes = {};
      moArrastaDur({}, m, b, ln, lado);
      ouvintes.pointermove({ clientX: x1 });
      ouvintes.pointerup();
    }
    return {
      definir(estado) {
        if ('fontes' in estado) fontes = estado.fontes;
        if ('vid' in estado) vid = estado.vid;
        if ('items' in estado) items = estado.items;
        if ('moList' in estado) { moList = estado.moList; moSeq = 0; }
        if ('resposta' in estado) { resposta = estado.resposta; enviado = null; }
        if ('peds' in estado) { moPeds.clear(); for (const [it, p] of estado.peds) moPeds.set(it, p); }
      },
      get ranges() { return ranges; },
      get edDur() { return edDur; },
      get moList() { return moList; },
      get enviado() { return enviado; },
      calcRanges, src2ed, ${FN.join(', ')}, arrastar
    };`
  return new Function(codigo)()
}

/**
 * Plano da exportação: exportar() (index.html) no modo "sem servidor" (location.protocol file:), que baixa o
 * _plano.json — aqui o baixar() guarda o plano em `plano`. Os motions vêm de motionsParaPlano() (motion.js) com o
 * .mov e o som já "renderizados" (m._arq, m._som). Os caminhos saem como C:/MIDIA_OFFLINE/<nome>.
 */
export function carregarExportacao() {
  const fonte = readFileSync(HTML, 'utf8')
  const motion = readFileSync(MOTION_JS, 'utf8')
  const yt = readFileSync(YOUTUBE_JS, 'utf8')
  const codigo = `
    let fontes = [], vid = null, items = [], ranges = [], edDur = 0, moList = [], moSomOn = true, moEstilo = 'ct', plano = null, mensagem = '';
    const GAP_PARTES = ${extrairConst(fonte, 'GAP_PARTES')};
    const RESPIRO_BASE_INI_F = ${extrairConst(fonte, 'RESPIRO_BASE_INI_F')};
    const SOMENTE_VIDEO = true, triVol = -20, vinSel = { ab: { on: false }, fe: { on: false } }, packs = [{ items: [] }], vinTitle = '', triSel = null;
    const location = { protocol: 'file:' };
    const $ = (id) => ({ value: 'pt', checked: false, set textContent(t) { if (id === 'expmsg') mensagem = t; } });
    function baixar(nome, obj) { if (nome.endsWith('_plano.json')) plano = JSON.parse(JSON.stringify(obj)); }
    function preposicionarPartes() {}
    function moXfEf(m) { return m.xf || null; }
    ${['MO_W'].map((n) => extrairLinha(motion, n)).join('\n')}
    ${extrairObjeto(motion, 'MO_TPL')}
    ${extrairObjeto(fonte, 'CT')}
    const r3=x=>Math.round(x*1000)/1000;
    ${['ordemPartes', 'fonteDe', 'limitesParte', 'keptGroups', 'calcRanges', 'src2ed', 'insRange', 'stockHit', 'enqPadrao', 'arquivoBanco', 'exportar'].map((n) => extrairFuncao(fonte, n)).join('\n')}
    ${['ytHit', 'ytInicio', 'ytChave'].map((n) => extrairFuncao(yt, n)).join('\n')}
    ${['moChave', 'motionsParaPlano'].map((n) => extrairFuncao(motion, n)).join('\n')}
    return {
      definir(estado) {
        if ('fontes' in estado) fontes = estado.fontes;
        if ('vid' in estado) vid = estado.vid;
        if ('items' in estado) items = estado.items;
        if ('moList' in estado) moList = estado.moList;
        if ('moSomOn' in estado) moSomOn = estado.moSomOn;
        plano = null; mensagem = '';
      },
      get plano() { return plano; },
      get mensagem() { return mensagem; },
      exportar, moChave, ytChave
    };`
  return new Function(codigo)()
}
