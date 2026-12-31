// A escolha de um som (a trilha ou um efeito) e o caminho até os controles dele ou até a aba Trilha e Efeitos Sonoros.
import { abrirControle, useAbaMeio } from './abaMeio'
import { definirSelVarias, selecionarMidia, useSelMidia, useSelVarias } from './insercaoPool'
import { useMotion } from './motionEstado'
import { useSonsIA } from './sonsIA'
import { selecionarVinheta, useSelVinheta } from './vinhetas'

/** Escolhe a trilha ou um efeito (o id dele). */
export function escolherSom(id: string) {
  selecionarMidia(null)
  definirSelVarias([])
  selecionarVinheta(null)
  useMotion.setState({ sel: null, pedFoco: null, marcando: null })
  useSonsIA.setState({ sel: id, aba: id === 'trilha' ? 'trilha' : 'efeito', erro: '' })
}
/** Escolhe o som e abre os controles dele. */
export function controlarSom(id: string) {
  escolherSom(id)
  abrirControle()
}
/** Abre a aba dos sons na trilha ou num efeito. criar = direto na criação com a Zivo IA. */
export function abrirSons(id = 'trilha', criar = false) {
  escolherSom(id)
  useSonsIA.setState({ outro: criar })
  useAbaMeio.setState({ aba: 'sons', antes: null })
}

// escolher uma mídia, um motion ou uma vinheta larga o som: o Delete vale para o que foi escolhido por último
const largar = () => useSonsIA.getState().sel && useSonsIA.setState({ sel: '' })
const parar = [
  useSelMidia.subscribe((s) => s.sel && largar()),
  useSelVarias.subscribe((s) => s.sel.length && largar()),
  useSelVinheta.subscribe((s) => s.lado && largar()),
  useMotion.subscribe((s, a) => ((s.sel && s.sel !== a.sel) || (s.pedFoco != null && s.pedFoco !== a.pedFoco)) && largar()),
]
import.meta.hot?.dispose(() => parar.forEach((p) => p()))
