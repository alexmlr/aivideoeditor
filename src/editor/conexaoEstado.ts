// A conexão com a IA da pessoa (Conexões): o que ela liberou, quem está ligado e o que já foi feito. Quem conversa com a ponte é conexao.ts.
import { create } from 'zustand'
import type { Resposta } from './ferramentasVer'
import { useEditor } from './store'

/** '' = desligada; procurando = nenhum programa de IA abriu a ponte ainda; permitir = o Chrome está perguntando se pode; outra = a conexão está em
 *  outra aba do Zivo; bloqueada = a resposta ao Chrome foi não. */
export type Fase = '' | 'procurando' | 'permitir' | 'ligada' | 'outra' | 'bloqueada'
/** Onde a pessoa usa a IA dela (os passos de cada um estão em conexoes.ts). */
export type Programa = 'claude' | 'code' | 'cursor' | 'vscode' | 'outro'

/** Um pedido que a IA fez. */
export interface Feito {
  id: number
  hora: number
  quem: string
  /** A ferramenta. */
  nome: string
  /** O que aconteceu, depois do nome da IA: "cortou 3 falas". */
  txt: string
  tipo: 'mudou' | 'olhou' | 'falhou'
  /** De um que falhou: o que a IA recebeu de volta. */
  porque?: string
  ver?: Resposta['ver']
  /** O projeto depois dele: enquanto for o mesmo, dá para desfazer direto do aviso. */
  ponto?: object
}
interface Guardado {
  ligada: boolean
  /** A IA pode mudar o projeto (senão, só olha). */
  muda: boolean
  /** Ela pode ver a imagem do vídeo. */
  imagem: boolean
  programa: Programa
}
interface Conexao extends Guardado {
  fase: Fase
  /** Os programas ligados: "Claude", "Claude e Cursor". */
  quem: string
  /** Está fazendo um pedido agora. */
  fazendo: boolean
  /** Os pedidos, do mais novo para o mais antigo. */
  feitos: Feito[]
  /** A última mudança, no alto da tela. */
  aviso: Feito | null
}

const CHAVE = 'edv-conexao'
const PADRAO: Guardado = { ligada: false, muda: true, imagem: false, programa: 'claude' }
function guardado(): Guardado {
  try {
    return { ...PADRAO, ...(JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Guardado>) }
  } catch {
    return PADRAO
  }
}
export const useConexao = create<Conexao>(() => ({ ...guardado(), fase: '', quem: '', fazendo: false, feitos: [], aviso: null }))

export function mudarConexao(p: Partial<Guardado>) {
  useConexao.setState(p)
  const { ligada, muda, imagem, programa } = useConexao.getState()
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ligada, muda, imagem, programa }))
  } catch {
    // (sem espaço no navegador: vale até fechar a página)
  }
}

/** Quantos pedidos a janela lembra. */
const MAX_FEITOS = 60
let proximo = 1
export function registrar(f: Omit<Feito, 'id' | 'hora'>) {
  const novo = { ...f, id: proximo++, hora: Date.now() }
  // (olhar a mesma coisa várias vezes seguidas é uma linha só)
  const repete = (a?: Feito) => f.tipo === 'olhou' && a?.tipo === 'olhou' && a.txt === f.txt && a.quem === f.quem
  useConexao.setState((s) => ({ feitos: [novo, ...s.feitos.slice(repete(s.feitos[0]) ? 1 : 0)].slice(0, MAX_FEITOS), ...(f.tipo === 'mudou' && { aviso: novo }) }))
}
export const fecharAviso = () => useConexao.setState({ aviso: null })

// (o que foi feito é deste projeto)
const sair = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useConexao.setState({ feitos: [], aviso: null })
})
import.meta.hot?.dispose(sair)
