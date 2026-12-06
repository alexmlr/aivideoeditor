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
