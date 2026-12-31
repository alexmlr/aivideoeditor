// Trocar um texto onde ele aparece: quais textos há num motion, na abertura ou no encerramento, onde cada um está na prévia, e o que está aberto
// para escrever. Quem vê o clique é motionPrevia.ts e vinhetaNaTela.ts; o campo que se abre junto do texto é TextoNaPrevia.tsx.
import { create } from 'zustand'
import { acharTextos, textoEm, type Lugar, type TextoAchado } from '../core/escrito'
import type { Campos } from '../core/motion'
import { alvosDe, camposDaVinheta, camposDeTexto, comTexto, modeloComTexto, semLinhasVazias, type CampoTexto } from '../core/trocaTexto'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { corDoTexto, type Vaga } from './coresVinheta'
import { versaoFontes } from './fontesMo'
import { guardadas } from './guardadas'
import { fichaDoMotion, moBoxTela, moEscrito, moTEstatico, moXfEf, type Desenhavel, type Quadro } from './motionDesenho'
import { acharMotion, mudarMotion, quadroAgora } from './motionEstado'
import { previaAtual } from './previa'
import { instanteBom, vinhetaEscrito } from './vinhetaDesenho'
import { imagensDo } from './vinhetaPrevia'
import { mostrarVinheta, mudarVinheta, vinhetaAtual } from './vinhetas'

export interface NaTela {
  campos: CampoTexto[]
  /** Onde cada texto está (px do quadro). Os que não aparecem agora ficam de fora. */
  lugares: TextoAchado[]
  /** Onde está a logo da abertura. */
  logo?: Lugar | null
}

const dosMotions = guardadas<NaTela>()
/** Os textos de um motion no instante t dele. */
export function textosDoMotion(m: Desenhavel, t: number, Q: Quadro): NaTela {
  const { x, y, s } = moXfEf(m, Q) ?? { x: 0, y: 0, s: 1 }
  return dosMotions([m.tpl, m.campos, m.tx, m.dito, m.dur, fichaDoMotion(m), Math.round(t * 1000), x, y, s, Q.w, versaoFontes.v], () => {
    const { textos, fixas } = moEscrito(m, t, Q)
    const campos = camposDeTexto(m.tpl, m.campos, fixas)
    const lugares = acharTextos(textos, alvosDe(campos))
    // (letras feitas de quadradinhos não são texto para o canvas: se só há um texto, ele é o desenho todo)
    const cheios = campos.filter((c) => c.valor.trim())
    if (!lugares.length && cheios.length === 1) {
      const { x0, y0, x1, y1 } = moBoxTela(m, Q)
      lugares.push({ id: cheios[0].id, x0, y0, x1, y1 })
    }
    return { campos, lugares }
  })
}
/** Um motion com tudo já na tela: é assim que ele fica enquanto a pessoa escreve nele. */
export const parado = <M extends Desenhavel>(m: M): M => ({ ...m, dito: null })
export function textosParados(m: Desenhavel, Q: Quadro): NaTela {
  const p = parado(m)
  return textosDoMotion(p, moTEstatico(p, Q), Q)
}

const dasVinhetas = guardadas<NaTela>()
/** Os textos (e a logo) da abertura ou do encerramento, `x` s depois de ele começar. */
export function textosDaVinheta(v: Vinheta, x: number, Q: Quadro): NaTela {
  const img = imagensDo(v)
  const tem = !!img.logo?.complete && !!img.logo.naturalWidth
  return dasVinhetas([v.modelo, !!v.midia, v.midia?.titulo, v.dur, Math.round(x * 1000), Q.w, tem, versaoFontes.v], () => {
    const { textos, logo, fixas } = vinhetaEscrito(v, Q.w, Q.h, x, img)
    const campos = camposDaVinheta(v.lado === 'abre', v.modelo, v.midia ? undefined : fixas)
    return { campos, lugares: acharTextos(textos, alvosDe(campos)), logo }
  })
}
const instanteDela = (v: Vinheta) => (v.midia ? Math.min(v.dur - 0.1, 0.5) : instanteBom(v.modelo, v.dur))
export const vinhetaParada = (v: Vinheta, Q: Quadro): NaTela => textosDaVinheta(v, instanteDela(v), Q)

// ---------- o que está aberto ----------
export type Dono = { k: 'motion'; id: string } | { k: 'vinheta'; lado: LadoVinheta }
interface Aberto {
  dono: Dono
  campo: CampoTexto
  /** Como estava ao abrir: o Esc volta a isto. */
  antes: Campos | ModeloVinheta
}
export const useTextoNaTela = create<{ aberto: Aberto | null }>(() => ({ aberto: null }))
/** O motion em que a pessoa está escrevendo ('' = nenhum). */
export const motionAberto = () => {
  const d = useTextoNaTela.getState().aberto?.dono
  return d?.k === 'motion' ? d.id : ''
}

/** Os textos do dono, com tudo na tela. null = ele não existe mais. */
export function textosDoDono(d: Dono): NaTela | null {
  const Q = quadroAgora()
  if (d.k === 'vinheta') return vinhetaParada(vinhetaAtual(d.lado), Q)
  const m = acharMotion(d.id)
  return m ? textosParados(m, Q) : null
}
const oQueTem = (d: Dono) => (d.k === 'vinheta' ? vinhetaAtual(d.lado).modelo : acharMotion(d.id)?.campos)

/** Qual das quatro cores pinta o texto aberto (null = ele não é da abertura nem do encerramento). */
export function corDoAberto(): Vaga | null {
  const { aberto } = useTextoNaTela.getState()
  if (aberto?.dono.k !== 'vinheta') return null
  const [v, Q] = [vinhetaAtual(aberto.dono.lado), quadroAgora()]
  const l = vinhetaParada(v, Q).lugares.find((x) => x.id === aberto.campo.id)
  return l ? corDoTexto(v, instanteDela(v), Q, l) : 'ct'
}

/** Abre um texto para escrever. */
export function abrirTexto(dono: Dono, id: string) {
  fecharTexto()
  const campo = textosDoDono(dono)?.campos.find((c) => c.id === id)
  const antes = oQueTem(dono)
  if (!campo || !antes) return
  const p = previaAtual.p
  if (p && (!p.paused || p.tocando)) p.pause()
  if (dono.k === 'vinheta') mostrarVinheta(dono.lado)
  useTextoNaTela.setState({ aberto: { dono, campo, antes } })
}
/** Fecha. `desfaz` = com o texto que estava lá. */
export function fecharTexto(desfaz = false) {
  const { aberto } = useTextoNaTela.getState()
  if (!aberto) return
  useTextoNaTela.setState({ aberto: null })
  const { dono, antes } = aberto
  if (oQueTem(dono) === antes) return
  if (dono.k === 'vinheta') {
    if (desfaz) mudarVinheta(dono.lado, { modelo: antes as ModeloVinheta })
    return
  }
  const m = acharMotion(dono.id)
  if (!m) return
  const campos = desfaz ? (antes as Campos) : semLinhasVazias(m.campos)
  if (campos !== m.campos) mudarMotion(m.id, { campos })
}
/** Troca um texto do dono, aberto ou não. */
export function escrever(dono: Dono, campo: CampoTexto, v: string) {
  if (dono.k === 'motion') return mudarMotion(dono.id, (x) => ({ campos: comTexto(x.tpl, x.campos, campo, v) }))
  const { modelo } = vinhetaAtual(dono.lado)
  mudarVinheta(dono.lado, { modelo: { ...modelo, ...modeloComTexto(modelo, campo, campo.max ? v.slice(0, campo.max) : v) } })
  mostrarVinheta(dono.lado)
}
/** O texto vizinho, na ordem dos ajustes (Tab e Shift+Tab). */
export function outroTexto(passo: 1 | -1) {
  const { aberto } = useTextoNaTela.getState()
  if (!aberto) return
  const { dono, campo } = aberto
  const { campos = [], lugares = [] } = textosDoDono(dono) ?? {}
  // (os vazios também valem: é um jeito de pôr o subtítulo que falta)
  const xs = campos.filter((c) => c.id === campo.id || !c.valor || !c.doDesenho || lugares.some((l) => l.id === c.id))
  if (xs.length < 2) return
  const i = xs.findIndex((c) => c.id === campo.id)
  abrirTexto(dono, xs[(Math.max(0, i) + passo + xs.length) % xs.length].id)
}

// ---------- o contorno do texto sob o mouse ----------
/** Quanto (px do quadro) se pode errar o texto e ainda pegá-lo. */
export const FOLGA_TEXTO = 10
export const textoSob = (n: NaTela, x: number, y: number) => textoEm(n.lugares, x, y, FOLGA_TEXTO)

/** O contorno que aparece em volta do texto que o clique vai abrir. */
export class Contorno {
  private el: HTMLElement | null = null
  private box: HTMLElement
  constructor(box: HTMLElement) {
    this.box = box
  }
  /** `a` = onde o quadro está na caixa (areaPrevia). */
  mostrar(l: Lugar | null, a: { k: number; ox: number; oy: number }) {
    if (!l) {
      // (o dos motions e o das aberturas dividem a mesma caixa: cada um só apaga o seu)
      if (this.el) this.box.classList.remove('sobretexto')
      this.el?.remove()
      this.el = null
      return
    }
    this.box.classList.add('sobretexto')
    if (!this.el) {
      this.el = document.createElement('i')
      this.el.className = 'txalvo'
      this.el.setAttribute('aria-hidden', 'true')
    }
    if (!this.el.isConnected) this.box.append(this.el)
    const s = this.el.style
    s.left = a.ox + l.x0 * a.k + 'px'
    s.top = a.oy + l.y0 * a.k + 'px'
    s.width = (l.x1 - l.x0) * a.k + 'px'
    s.height = (l.y1 - l.y0) * a.k + 'px'
  }
}
