// O caminho até a abertura e o encerramento, de onde quer que se clique neles: quem já está no vídeo abre no Controle de Efeitos; quem ainda não está,
// na aba Aberturas, que é onde se escolhe um.
import type { LadoVinheta } from '../core/vinheta'
import { abrirControle, useAbaMeio } from './abaMeio'
import { definirSelVarias, selecionarMidia } from './insercaoPool'
import { useMotion } from './motionEstado'
import { useSonsIA } from './sonsIA'
import { irParaLado, noVideo, selecionarVinheta, useIntro, type ParteIntro } from './vinhetas'

/** Escolhe a vinheta e abre o que cuida dela. */
export function abrirIntro(lado: LadoVinheta, parte: ParteIntro = useIntro.getState().parte) {
  selecionarMidia(null)
  definirSelVarias([])
  useSonsIA.setState({ sel: '' })
  useMotion.setState({ sel: null, pedFoco: null })
  selecionarVinheta(lado)
  irParaLado(lado)
  useIntro.setState({ parte })
  if (noVideo(lado)) abrirControle()
  else useAbaMeio.setState({ aba: 'intro', antes: null })
}
