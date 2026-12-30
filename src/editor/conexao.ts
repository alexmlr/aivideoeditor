// Liga esta página à ponte (scripts/conexao/ponte.mjs), o programa pequeno que a IA da pessoa abre no computador dela, e faz o que a IA pede, um
// pedido por vez (ferramentasIA.ts). Os recados chegam numa resposta que fica aberta, um por linha. Se ela cai, a página procura a ponte de novo; se
// há mais de uma aba do Zivo, a conexão é da última que a pessoa usou.
import { FERRAMENTAS, PONTE } from '../core/ponte'
import { registrar, useConexao, type Fase } from './conexaoEstado'
import { executar } from './ferramentasIA'
import { pontoAgora } from './historico'
import { pausa } from './relogio'

const ONDE = 'http://127.0.0.1:' + PONTE.porta
/** Esta página, enquanto não for recarregada. */
const SESSAO = Math.random().toString(36).slice(2) + Date.now().toString(36)

interface Programa {
  nome: string
  titulo?: string
}
type Recado =
  | { t: 'oi' | 'quem'; quem: Programa[] }
  | { t: 'pede'; id: number; nome: string; entrada: unknown; quem: Programa | null }
  | { t: 'larga'; id: number }
  | { t: 'outra' | 'bip' | 'ferramentas' }

const NOMES: [RegExp, string][] = [
  [/claude-code/i, 'Claude Code'],
  [/^claude/i, 'Claude'],
  [/cursor/i, 'Cursor'],
  [/visual studio code|vscode/i, 'VS Code'],
  [/^codex/i, 'Codex'],
  [/windsurf/i, 'Windsurf'],
]
/** O nome do programa, como a pessoa o conhece. */
export const nomeDoPrograma = (p: Programa | null): string => (p && (NOMES.find(([r]) => r.test(p.nome))?.[1] ?? (p.titulo || p.nome))) || 'A sua IA'

const mandar = (rota: string, dados: unknown, signal?: AbortSignal) =>
  fetch(ONDE + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados), cache: 'no-store', signal })

// ---------- os pedidos ----------

/** O que a IA fez ao só olhar, para a lista da janela. */
const OLHOU: Record<string, string> = {
  ver_projeto: 'viu como está o projeto',
  ler_roteiro: 'leu o roteiro',
  ver_opcoes: 'viu as opções do editor',
  ver_midias: 'viu as mídias',
  ver_quadro: 'viu a imagem do vídeo',
  ler_para_traduzir: 'leu o que falta traduzir',
  ir_para: 'mostrou um ponto do vídeo',
}
const largados = new Set<number>()
let fila = Promise.resolve()
async function fazer({ id, nome, entrada, quem }: Extract<Recado, { t: 'pede' }>) {
  if (largados.delete(id)) return
  useConexao.setState({ fazendo: true })
  const { muda, imagem } = useConexao.getState()
  const antes = pontoAgora()
  const r = await executar(nome, entrada, { muda, imagem })
  const depois = pontoAgora()
  const base = { quem: nomeDoPrograma(quem), nome }
  if (r.erro) registrar({ ...base, tipo: 'falhou', txt: 'pediu “' + (FERRAMENTAS.find((f) => f.nome === nome)?.titulo ?? nome) + '”, e não deu', porque: r.texto })
  else if (r.fez) registrar({ ...base, tipo: 'mudou', txt: r.fez, ver: r.ver, ...(depois && depois !== antes && { ponto: depois }) })
  else registrar({ ...base, tipo: 'olhou', txt: OLHOU[nome] ?? 'olhou o projeto' })
  useConexao.setState({ fazendo: false })
  const { texto, imagem: foto, erro } = r
  // (se a ponte caiu, a IA também: não há a quem responder)
  await mandar('/resposta', { id, texto, imagem: foto, erro }).catch(() => undefined)
}

// ---------- a ligação ----------

const mostrar = (fase: Fase, quem = '') => {
  const s = useConexao.getState()
  if (s.fase !== fase || s.quem !== quem) useConexao.setState({ fase, quem })
}
const nomes = new Intl.ListFormat('pt-BR')
const mostrarQuem = (quem: Programa[]) => (quem.length ? mostrar('ligada', nomes.format([...new Set(quem.map(nomeDoPrograma))])) : mostrar('procurando'))

/** A resposta ao Chrome, que pergunta uma vez se o site pode falar com os apps deste computador. ('' = ele não pergunta) */
async function permissao(): Promise<PermissionState | ''> {
  for (const name of ['loopback-network', 'local-network-access']) {
    try {
      return (await navigator.permissions.query({ name: name as PermissionName })).state
    } catch {
      // (um nome que este navegador não conhece)
    }
  }
  return ''
}

/** Fica ouvindo a ponte até a conexão cair. Diz se foi outra aba que assumiu. */
async function ouvir(signal: AbortSignal): Promise<boolean> {
  // (sem resposta por um tempo e sem recusa: a pergunta do Chrome está na tela)
  const espera = setTimeout(() => void permissao().then((p) => p === 'prompt' && !signal.aborted && mostrar('permitir')), 700)
  const r = await mandar('/pagina', { sessao: SESSAO, ferramentas: FERRAMENTAS }, signal).finally(() => clearTimeout(espera))
  if (!r.ok || !r.body) return false
  const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader()
  for (let resto = ''; ; ) {
    const { done, value } = await leitor.read()
    if (done) return false
    const linhas = (resto + value).split('\n')
    resto = linhas.pop()!
    for (const l of linhas) {
      const m = JSON.parse(l) as Recado
      if (m.t === 'outra') return true
      if (m.t === 'oi' || m.t === 'quem') mostrarQuem(m.quem)
      else if (m.t === 'larga') largados.add(m.id)
      else if (m.t === 'pede') fila = fila.then(() => fazer(m)).catch(console.error)
    }
  }
}

let vez = 0
let corta = new AbortController()
async function procurar() {
  const minha = ++vez
  corta.abort()
  for (let n = 0; ; n++) {
    corta = new AbortController()
    const { signal } = corta
    const outra = await ouvir(signal).catch(() => false)
    if (minha !== vez) return
    if (outra) return mostrar('outra')
    mostrar((await permissao()) === 'denied' ? 'bloqueada' : 'procurando')
    // (no começo a pessoa está esperando; a ponte aguarda a página por 8 s)
    await pausa(n < 40 ? 1500 : 4000)
    if (minha !== vez) return
  }
}

/** Mantém a página ligada à ponte até a função devolvida ser chamada. */
export function manterConexao(): () => void {
  const fim = new AbortController()
  const { signal } = fim
  mostrar('procurando')
  void procurar()
  // de volta a esta aba: é nela que a conexão fica
  const voltou = () => {
    if (document.visibilityState === 'visible' && useConexao.getState().fase !== 'ligada') void procurar()
  }
  addEventListener('focus', voltou, { signal })
  document.addEventListener('visibilitychange', voltou, { signal })
  return () => {
    fim.abort()
    vez++
    corta.abort()
    mostrar('')
  }
}
/** Traz a conexão para esta aba (ou tenta de novo agora). */
export const usarNestaAba = () => void procurar()
