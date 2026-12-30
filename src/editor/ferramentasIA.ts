// O que a IA conectada pede ao editor (Conexões): confere o pedido e o que a pessoa liberou, faz e responde num texto curto. A lista das ferramentas
// está em core/ponte.ts e quem traz os pedidos é conexao.ts. Aqui não há nada que gaste créditos, exporte ou apague arquivos: isso é com a pessoa.
// Cada pedido que muda o vídeo é um passo só do desfazer.
import { conferirEntrada } from '../core/entradaIA'
import { FERRAMENTAS } from '../core/ponte'
import { useAbaMeio, type AbaMeio } from './abaMeio'
import { abrirPublicar } from './abaPublicar'
import { controlarBloco } from './controle'
import { emAndamento } from './emAndamento'
import { cortarFalas, cortarPalavras, corrigirTexto, criarMotions, desfazerIA, guardarTextos, guardarTraducao, inserirMidias, irParaEtapa, irParaPedido, moverFala, mudarAbertura, mudarEfeitosIA, mudarLegendasIA, mudarMotionIA, mudarTrilha, mudarVelocidade, naEtapaDoVideo, tirarMidias, tirarMotions, usarTemplate } from './ferramentasMudar'
import { lerParaTraduzir, lerRoteiro, Nao, SEM_PROJETO, verMidias, verOpcoes, verProjeto, verQuadro, type Resposta } from './ferramentasVer'
import { passoNovo } from './historico'
import { irParaFala } from './irFala'
import { acharMotion, selecionarMotion } from './motionEstado'
import { useEditor } from './store'

export type { Resposta }
/** O que a pessoa liberou em Conexões. */
export interface Liberado {
  /** A IA pode mudar o projeto (senão, só olha). */
  muda: boolean
  /** Ela pode ver a imagem do vídeo. */
  imagem: boolean
}

type Faz = (e: never) => Resposta | Promise<Resposta>
const FAZ: Record<string, Faz> = {
  ver_projeto: verProjeto, ler_roteiro: lerRoteiro, ver_opcoes: verOpcoes, ver_midias: verMidias, ver_quadro: verQuadro, ler_para_traduzir: lerParaTraduzir,
  cortar_falas: cortarFalas, cortar_palavras: cortarPalavras, corrigir_texto: corrigirTexto,
  mover_fala: moverFala, mudar_velocidade: mudarVelocidade, mudar_efeitos: mudarEfeitosIA,
  criar_motions: criarMotions, mudar_motion: mudarMotionIA, tirar_motions: tirarMotions, usar_template: usarTemplate,
  mudar_legendas: mudarLegendasIA, mudar_abertura: mudarAbertura, inserir_midias: inserirMidias, tirar_midias: tirarMidias, mudar_trilha: mudarTrilha,
  guardar_textos: guardarTextos, guardar_traducao: guardarTraducao,
  ir_para: irParaPedido, desfazer: desfazerIA,
}
/** Onde a mudança aparece na coluna do meio da etapa de Mídias. O que está aqui só existe no vídeo montado: antes de mudar, o editor vai para lá. */
const ABA: Record<string, AbaMeio | ''> = {
  mover_fala: '', mudar_velocidade: '', mudar_efeitos: '',
  criar_motions: 'motion', mudar_motion: 'motion', tirar_motions: 'motion', usar_template: 'motion',
  mudar_legendas: 'legendas', mudar_abertura: 'intro', inserir_midias: 'midias', tirar_midias: 'midias', mudar_trilha: 'sons',
}
const OCUPADO = { exportar: 'exportando o vídeo', editar: 'editando o vídeo todo com a Zivo IA', decupar: 'transcrevendo e cortando o vídeo' }
/** Dá para pedir mesmo sem um projeto aberto. */
const SEM_VIDEO = ['ver_projeto']

const negado = (texto: string): Resposta => ({ texto, erro: true })

/** Faz o que a IA pediu. Nunca falha: o que não deu certo volta escrito, para ela corrigir ou explicar à pessoa. */
export async function executar(nome: string, dados: unknown, pode: Liberado): Promise<Resposta> {
  const f = FERRAMENTAS.find((x) => x.nome === nome)
  if (!f || !FAZ[nome]) return negado('Este editor não conhece a ferramenta "' + nome + '". Peça para a pessoa atualizar a página do Zivo.')
  const x = conferirEntrada(f, dados)
  if ('erro' in x) return negado(x.erro)
  if (!useEditor.getState().pronto && !SEM_VIDEO.includes(nome)) return negado(SEM_PROJETO)
  if (nome === 'ver_quadro' && !pode.imagem) return negado('A pessoa não liberou a imagem do vídeo. Se for preciso, peça para ela ligar "Ver a imagem do vídeo" em Conexões, no menu do lado do editor.')
  const muda = !f.le && nome !== 'ir_para'
  if (muda) {
    if (!pode.muda) return negado('A pessoa deixou a conexão só para leitura: diga a ela o que você mudaria. Para liberar, ela liga "Mudar o projeto" em Conexões, no menu do lado do editor.')
    const indo = emAndamento()
    if (indo && indo !== 'ia') return negado('O editor está ' + OCUPADO[indo] + '. Espere terminar e tente de novo.')
  }
  try {
    if (nome in ABA) await naEtapaDoVideo()
    if (muda) passoNovo()
    return await FAZ[nome](x.entrada as never)
  } catch (e) {
    if (e instanceof Nao) return negado(e.message)
    console.error(e)
    return negado('O editor não conseguiu fazer isso: ' + ((e as Error).message || e))
  } finally {
    // (o que a pessoa mudar logo depois é outro passo)
    if (muda) passoNovo()
  }
}

/** Leva a pessoa até o que a IA mudou (o "Ver" do aviso). */
export async function verMudanca(nome: string, ver?: Resposta['ver']) {
  if (nome === 'guardar_textos' || nome === 'guardar_traducao') {
    await irParaEtapa('/exportacao')
    return abrirPublicar(nome === 'guardar_textos' ? 'textos' : 'idiomas')
  }
  if (nome in ABA) await naEtapaDoVideo()
  const aba = ABA[nome]
  if (aba && location.pathname === '/inserts') useAbaMeio.setState({ aba })
  if (ver?.motion && acharMotion(ver.motion)) return selecionarMotion(ver.motion)
  const i = ver?.uid == null ? -1 : useEditor.getState().items.findIndex((it) => it.uid === ver.uid)
  if (i < 0) return
  irParaFala(i)
  // (o que ela mudou no vídeo gravado fica à vista nos controles dele)
  if (nome === 'mudar_efeitos' || nome === 'mudar_velocidade') controlarBloco({ uid: ver!.uid! }, nome === 'mudar_efeitos' ? 'efeitos' : 'velocidade')
}
