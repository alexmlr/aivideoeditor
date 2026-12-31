// O que está escolhido na linha do tempo (ou na prévia) e o caminho até a aba Controle de Efeitos, onde ficam os controles dele. A escolha não é
// guardada aqui: quem a guarda é cada parte (a mídia, o bloco do vídeo, o motion, o som, a abertura), e a aba lê na mesma ordem da tecla Delete.
import { create } from 'zustand'
import type { FamiliaFx } from '../core/efeitosVideo'
import type { LadoVinheta } from '../core/vinheta'
import { abrirControle, useAbaMeio } from './abaMeio'
import { definirSelVarias, selecionarMidia, useSelMidia, useSelVarias, type RefMidia } from './insercaoPool'
import { selecionarBloco, useSelVideo, type AlvoVideo } from './montagemVideo'
import { useMotion } from './motionEstado'
import { useSonsIA } from './sonsIA'
import { useEditor } from './store'
import { selecionarVinheta, useSelVinheta } from './vinhetas'

export type ParteMidia = 'efeitos' | 'ajustes' | 'transicao' | 'som'
export type ParteVideo = 'efeitos' | 'velocidade' | 'bloco'
/** Entrada, saída ou a mesma transição nas duas. */
export type LadoTr = 'e' | 'd' | 'ed'

interface Estado {
  /** A parte aberta no painel da mídia e no do vídeo gravado: continua a mesma de uma escolha para a outra. */
  midia: ParteMidia
  video: ParteVideo
  lado: LadoTr
  /** A parte em que o painel estava antes de um marcador da linha do tempo abrir a transição. */
  volta: ParteMidia | null
  /** O tipo de efeito à vista. null = ninguém escolheu ainda. */
  familia: FamiliaFx | 'todos' | null
}
export const useControle = create<Estado>(() => ({ midia: 'efeitos', video: 'efeitos', lado: 'ed', volta: null, familia: null }))

/** Escolhe a mídia e abre os controles dela. */
export function controlarMidia(uid: number, camada: number, parte?: ParteMidia) {
  selecionarVinheta(null)
  selecionarMidia({ uid, camada })
  const { volta } = useControle.getState()
  // (a transição aberta por um marcador não fica para a mídia seguinte)
  if (parte || volta) useControle.setState({ midia: parte ?? volta!, volta: null })
  abrirControle()
}
/** Escolhe a mídia e abre a transição de um lado dela. */
export function controlarTransicao(uid: number, camada: number, lado: LadoTr) {
  selecionarVinheta(null)
  selecionarMidia({ uid, camada })
  useControle.setState((s) => ({ midia: 'transicao', lado, volta: s.volta ?? (s.midia === 'transicao' ? null : s.midia) }))
  abrirControle()
}
/** Escolhe o bloco do vídeo gravado (ou o espaço em branco antes dele) e abre os controles dele. */
export function controlarBloco(alvo: AlvoVideo, parte?: ParteVideo) {
  selecionarBloco(alvo)
  if (parte) useControle.setState({ video: parte })
  abrirControle()
}

/** A transição deste lado da mídia está aberta na aba. */
export function useTransicaoAberta(uid: number, camada: number, lado: 'e' | 'd'): boolean {
  const naAba = useAbaMeio((s) => s.aba === 'efeitos')
  const naParte = useControle((s) => s.midia === 'transicao' && (s.lado === lado || s.lado === 'ed'))
  const dela = useSelMidia((s) => s.sel?.uid === uid && s.sel.camada === camada)
  return naAba && naParte && dela
}

// escolher um motion (na linha do tempo, na coluna do roteiro ou na prévia) solta a abertura e as mídias: os ajustes que aparecem são os dele
const parar = useMotion.subscribe((s, a) => {
  if (!(s.sel && s.sel !== a.sel) && !(s.pedFoco != null && s.pedFoco !== a.pedFoco)) return
  if (useSelVinheta.getState().lado) selecionarVinheta(null)
  if (useSelMidia.getState().sel || useSelVarias.getState().sel.length) selecionarMidia(null)
})
// e escolher a abertura (ou o encerramento) solta todo o resto
const parar2 = useSelVinheta.subscribe((s, a) => {
  if (!s.lado || s.lado === a.lado) return
  if (useMotion.getState().sel || useMotion.getState().giz) useMotion.setState({ sel: null, giz: null })
  if (useSelMidia.getState().sel || useSelVarias.getState().sel.length) selecionarMidia(null)
  if (useSonsIA.getState().sel) useSonsIA.setState({ sel: '' })
})
import.meta.hot?.dispose(() => (parar(), parar2()))

/** Solta o que estiver escolhido: a aba volta a ficar vazia. */
export function soltarEscolha() {
  selecionarMidia(null)
  definirSelVarias([])
  selecionarVinheta(null)
  selecionarBloco(null)
  if (useMotion.getState().sel) useMotion.setState({ sel: null })
  // (na aba Motion Graphics, o motion que a pessoa está criando continua ali)
  if (useMotion.getState().pedFoco != null && useAbaMeio.getState().aba === 'efeitos') useMotion.setState({ pedFoco: null })
  if (useSonsIA.getState().sel) useSonsIA.setState({ sel: '' })
}

export type Alvo =
  | { k: 'abertura'; lado: LadoVinheta }
  | { k: 'motion'; id: string }
  /** O trecho marcado no roteiro, que ainda não virou motion. */
  | { k: 'rascunho'; uid: number }
  | { k: 'som'; id: string }
  | { k: 'bloco'; uid: number }
  | { k: 'espaco'; uid: number }
  | { k: 'midias'; refs: RefMidia[] }

/** O que a aba controla agora. null = nada escolhido. */
export function useAlvo(): Alvo | null {
  const lado = useSelVinheta((s) => s.lado)
  const dentro = useEditor((s) => !!lado && s.vinhetas.some((v) => v.lado === lado))
  const mo = useMotion((s) => s.sel)
  const temMo = useEditor((s) => !!mo && s.motions.some((m) => m.id === mo))
  const ped = useMotion((s) => s.pedFoco)
  const temPed = useEditor((s) => ped != null && s.moPeds.some((p) => p.uid === ped))
  const som = useSonsIA((s) => s.sel)
  const temSom = useEditor((s) => !!som && s.sons.some((x) => x.id === som))
  const bloco = useSelVideo((s) => s.sel)
  const varias = useSelVarias((s) => s.sel)
  const uma = useSelMidia((s) => s.sel)
  if (dentro) return { k: 'abertura', lado: lado! }
  if (temMo) return { k: 'motion', id: mo! }
  if (temPed) return { k: 'rascunho', uid: ped! }
  if (temSom) return { k: 'som', id: som }
  if (bloco) return { k: bloco.vao ? 'espaco' : 'bloco', uid: bloco.uid }
  if (varias.length > 1) return { k: 'midias', refs: varias }
  return uma ? { k: 'midias', refs: [uma] } : null
}
