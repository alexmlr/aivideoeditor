// O caminho até a aba Aberturas, de onde quer que se clique na abertura ou no encerramento.
import type { LadoVinheta } from '../core/vinheta'
import { useAbaMeio } from './abaMeio'
import { definirSelVarias, selecionarMidia } from './insercaoPool'
import { useMotion } from './motionEstado'
import { useSonsIA } from './sonsIA'
import { irParaLado, selecionarVinheta, useIntro, type ParteIntro } from './vinhetas'

/** Escolhe a vinheta e abre a aba Aberturas nela. */
export function abrirIntro(lado: LadoVinheta, parte: ParteIntro = useIntro.getState().parte) {
  selecionarMidia(null)
  definirSelVarias([])
  useSonsIA.setState({ sel: '' })
  useMotion.setState({ sel: null, pedFoco: null })
  selecionarVinheta(lado)
  irParaLado(lado)
  useIntro.setState({ parte })
  useAbaMeio.setState({ aba: 'intro' })
}
