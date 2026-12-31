// O que "Editar o vídeo todo com Zivo IA" pode escolher (as listas que o editor tem hoje, com uma linha sobre cada opção: é o que a IA lê), o
// que a conta precisa saber do vídeo aberto e como cada parte do plano aparece na tela.
import { ESTILOS_AUDIO, type EstiloPronto } from '../core/audio/ajustes'
import { ligada, planoPadrao, type OpcoesEdicao, type ParteEdicao, type PlanoEdicao } from '../core/edicaoIA'
import { GRUPOS_KIT } from '../core/kits'
import { moFalasIA } from '../core/motion'
import { ehCena } from '../core/motionCena'
import { trechosDaGravacao, trechosDaMontagem } from './agora'
import { ESTILOS_MIDIA } from './AmostraEstilo'
import { contaDosMotions, custoDe, jaFeita, minhasNoVideo, nomeMidias, somaCustos, type ContaVideo, type Custo } from './custoEdicao'
import { custosDoEnvio } from './custoEnvio'
import { estimarSom } from './estimativaIA'
import { fmtTempo } from './formato'
import { roteiroMantido } from './geracaoIA'
import { todosKits, useKits } from './kits'
import { ESTILOS_LEG, semAnimacao } from './legendas'
import { ESTILOS_MINI } from './miniatura'
import { useMotion } from './motionEstado'
import { descreve } from './modelosServe'
import { MOTOR_IMAGEM } from './motoresIA'
import { souAdmin } from './quemVe'
import { midiaPorId } from './pool'
import { CLIMAS, segundosDaTrilha, trilhaDe } from './sonsIA'
import { CLIMAS_INTRO } from './somIntro'
import { ehVertical, useEditor } from './store'
import { MODELOS } from './vinhetaDesenho'
import { textosDe } from './vinhetas'
import { faltaIA, segundosPagos, USD_MINUTO_IA } from './vozIA'

// ---------- as opções ----------

/** O som feito para a animação da abertura (o do próprio modelo). */
export const CLIMA_DO_MODELO = 'modelo'
/** (os modelos que pedem o logo da pessoa ficam de fora: a IA não tem de onde tirá-lo) */
const modelosDe = (lado: 'abre' | 'fecha') => MODELOS.filter((m) => m.lado === lado && !m.id.startsWith('marca'))
const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id)

export const opcoesEdicao = (): OpcoesEdicao => ({
  audio: ['auto', ...Object.keys(ESTILOS_AUDIO)],
  climas: Object.keys(CLIMAS),
  abre: ids(modelosDe('abre')),
  fecha: ids(modelosDe('fecha')),
  climasAbre: [CLIMA_DO_MODELO, ...Object.keys(CLIMAS_INTRO)],
  estilosMidia: ids(ESTILOS_MIDIA),
  templates: ids(todosKits()),
  legendas: ids(ESTILOS_LEG),
  miniaturas: ids(ESTILOS_MINI),
})

/** O plano sem IA, com o template que a pessoa já usa. */
export function planoBase(op: OpcoesEdicao, v: ContaVideo): PlanoEdicao {
  const p = planoPadrao(op, v)
  return { ...p, motions: { ...p.motions, template: useKits.getState().atual } }
}

/** As opções por escrito, para a IA escolher sabendo o que cada uma é. */
export function catalogo(): string {
  const lista = (titulo: string, xs: [string, string][]) => titulo + '\n' + xs.map(([id, d]) => '- ' + id + ': ' + d).join('\n')
  const grupo = new Map<string, string>(GRUPOS_KIT)
  const { meus } = useKits.getState()
  return [
    lista('audio.estilo (o tratamento da voz; é feito no computador da pessoa e não custa)', [
      ['auto', 'Automático, o que a gravação pede'],
      ...Object.entries(ESTILOS_AUDIO).map(([id, e]): [string, string] => [id, e.n + '. ' + e.d]),
    ]),
    lista('trilha.clima (a música de fundo)', Object.entries(CLIMAS).map(([id, c]): [string, string] => [id, c.n + '. ' + c.d])),
    lista('abertura.modelo', modelosDe('abre').map((m) => [m.id, descreve(m)])),
    lista('abertura.clima (o som da abertura)', [
      [CLIMA_DO_MODELO, 'O som feito para a animação, em sincronia com ela'],
      ...Object.entries(CLIMAS_INTRO).map(([id, c]): [string, string] => [id, c.n]),
    ]),
    lista('encerramento.modelo', modelosDe('fecha').map((m) => [m.id, descreve(m)])),
    lista('encerramento.convite e encerramento.apoio (são textos, não ids: o que fica escrito na tela no fim, sem @, link nem telefone que a pessoa não deu)', [
      ['convite', 'até 40 letras. Escreva sempre: o que ela pediu ou, sem pedido, o que combina com o lugar onde o vídeo vai ser publicado ("Siga para mais dicas", "Inscreva-se no canal", "Chame no WhatsApp")'],
      ['apoio', 'uma linha menor embaixo do convite, até 50 letras. Pode ser string vazia'],
    ]),
    lista('midias (o que a IA cria para cobrir a fala)', [
      ['só imagens paradas', 'elas entram com um movimento lento. Vídeos criados por IA ainda não existem no aplicativo: não ofereça, não prometa e, se a pessoa pedir, diga que eles chegam em breve e que as gravações dela podem entrar agora'],
    ]),
    lista('midias.estilo', ESTILOS_MIDIA.map((e) => [e.id, e.nome])),
    lista('motions.template (o visual dos motion graphics)', todosKits().map((k) => [k.id, k.n + (meus.includes(k) ? ' (criado pela pessoa)' : ' (' + (grupo.get(k.grupo ?? '') ?? 'outro') + ')') + '. ' + k.desc])),
    lista('motions.impacto (sim ou não: além dos outros motions, a IA acha os pontos altos do vídeo e monta uma cena de tela cheia em cada um, com a imagem de quem fala numa moldura, um fundo e elementos animados)', [
      ['true', 'vídeo com energia: redes, vendas, motivação, listas, curiosidades, uma virada ou um número que surpreende'],
      ['false', 'vídeo calmo ou sério, homenagem, entrevista longa, e quando a tela já é o conteúdo (jogo, programa, produto o tempo todo)'],
    ]),
    lista(
      'legendas.estilo (na exportação, as animadas já saem na imagem do vídeo; ' + ids(ESTILOS_LEG.filter((e) => semAnimacao(e.id))).join(' e ') + ', sem animação, saem num arquivo .srt separado, e a pessoa pode trocar. Sobre como as legendas saem, vale o que está nesta linha)',
      ESTILOS_LEG.map((e) => [e.id, e.n + '. ' + e.d]),
    ),
    lista('miniatura.estilo', ESTILOS_MINI.map((e) => [e.id, e.nome + '. ' + e.d])),
  ].join('\n\n')
}

// ---------- o vídeo ----------

/** Antes da transcrição, uma previsão: quanto da gravação costuma ficar, as letras ditas por minuto e os segundos de cada fala. */
const PARTE_FICA = 0.85
const LETRAS_MIN = 850
const SEG_FALA = 5

/** O que já está no vídeo: a IA não refaz. */
export function jaNoVideo(): ParteEdicao[] {
  const { audio, sons, vinhetas } = useEditor.getState()
  return [...(audio.ia ? (['voz'] as const) : []), ...(trilhaDe(sons) ? (['trilha'] as const) : []), ...vinhetas.map((v) => (v.lado === 'abre' ? 'abertura' : 'encerramento') as ParteEdicao)]
}

/** As mídias da pessoa, como a conta precisa delas. */
export const midiasDela = (ids: string[]) =>
  ids.flatMap((id) => {
    const m = midiaPorId(id)
    return m ? [{ id, nome: m.nome, video: !!m.video, dur: m.dur ?? 0 }] : []
  })

export function contaDoVideo(feito: ParteEdicao[] = jaNoVideo()): ContaVideo {
  const ed = useEditor.getState()
  const cenas = ed.motions.filter((m) => ehCena(m.tpl)).length
  const comum = { vertical: ehVertical(ed.fontes), motions: ed.motions.length, cenas, gosto: useMotion.getState().impacto.ids, feito, minhas: midiasDela }
  if (ed.pronto) {
    const { ranges, items } = trechosDaGravacao()
    const { edDur } = trechosDaMontagem()
    return {
      ...comum,
      dur: edDur,
      letras: roteiroMantido().length,
      falas: moFalasIA(items).length,
      transcrever: 0,
      decupar: 0,
      voz: (segundosPagos(faltaIA(ranges.map((r) => [r.s, r.e]))) / 60) * USD_MINUTO_IA,
      trilha: estimarSom('trilha', segundosDaTrilha(edDur)),
    }
  }
  const dur = ed.fontes.reduce((a, f) => a + (f.dur || 0), 0) * PARTE_FICA
  return {
    ...comum,
    dur,
    letras: Math.round((dur / 60) * LETRAS_MIN),
    falas: Math.max(1, Math.round(dur / SEG_FALA)),
    ...(custosDoEnvio(ed) ?? { transcrever: 0, decupar: 0 }),
    voz: (dur / 60) * USD_MINUTO_IA,
    trilha: estimarSom('trilha', segundosDaTrilha(dur)),
  }
}

/** Letras da fala (ou do roteiro) que vão para a IA. */
export const MAX_ROTEIRO = 14000
/** O vídeo por escrito, para a IA: o formato, a duração, o que a pessoa já pôs nele e, se já existir, o que é dito nele. */
export function dadosDoVideo(dela: ParteEdicao[] = jaNoVideo(), editado = false): { video: string; roteiro: string } {
  const { fontes, falantes, pronto, titulo, roteiro } = useEditor.getState()
  const bruto = fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const feito = dela.map((k) => NOMES[k].toLowerCase())
  const nome = (fontes[0]?.name ?? '').replace(/\.[^.]+$/, '').slice(0, 80)
  const linhas = [
    'Gravação: ' + fmtTempo(bruto) + ' de duração, ' + (ehVertical(fontes) ? 'em pé (9:16)' : 'deitada (16:9)') + (fontes.length > 1 ? ', em ' + fontes.length + ' partes' : '') + '.',
    'Pessoas falando: ' + (falantes > 2 ? '3 ou mais' : falantes) + '.',
    nome && 'Nome do arquivo: ' + nome,
    pronto
      ? 'Já foi transcrita e cortada: o vídeo editado tem ' + fmtTempo(trechosDaMontagem().edDur) + '.' + (titulo.trim() ? ' Título sugerido na decupagem: “' + titulo.trim() + '”.' : '')
      : 'Ainda não foi transcrita: você não sabe o que é dito nela além do que a pessoa contar.',
    feito.length ? (editado ? 'Foi a própria pessoa que pôs no vídeo (só troque se ela pedir): ' : 'A pessoa já pôs no vídeo, e fica como está: ') + feito.join(', ') + '.' : '',
  ]
  const texto = pronto ? roteiroMantido() : roteiro.trim()
  return { video: linhas.filter(Boolean).join('\n'), roteiro: texto && (pronto ? 'O que é dito no vídeo:\n' : 'O roteiro que a pessoa escreveu para ele:\n') + texto.slice(0, MAX_ROTEIRO) }
}

// ---------- o plano na tela ----------

/** Uma linha do plano. Os cortes e o tratamento da voz são de todo vídeo: não têm chave. */
export type ItemPlano = 'cortes' | 'audio' | ParteEdicao
export const NOMES: Record<ItemPlano, string> = {
  cortes: 'Cortes',
  audio: 'Tratamento da voz',
  voz: 'Voz limpa com Zivo IA',
  trilha: 'Trilha sonora',
  abertura: 'Abertura',
  minhas: 'Minhas mídias',
  midias: 'Mídias com Zivo IA',
  motions: 'Motion Graphics',
  legendas: 'Legendas Animadas',
  encerramento: 'Encerramento',
  miniatura: 'Miniatura (thumbnail)',
}
export interface LinhaPlano {
  k: ItemPlano
  n: string
  /** O que a IA escolheu para ela. */
  d: string
  custo: Custo
  /** Ligada no plano, ou já no vídeo (as sem chave estão sempre). */
  on: boolean
  chave: boolean
}
const TAM: Record<PlanoEdicao['legendas']['tam'], string> = { pequena: 'pequenas', media: '', grande: 'grandes' }
const LUGAR: Record<PlanoEdicao['legendas']['lugar'], string> = { baixo: '', meio: 'no meio da tela', alto: 'no alto' }
const junta = (...xs: (string | false | undefined)[]) => xs.filter(Boolean).join(' · ')

/** O que a IA escolheu para esta parte, numa linha. */
export function detalheDe(k: ItemPlano, p: PlanoEdicao, v: ContaVideo): string {
  const modelo = (id: string) => MODELOS.find((m) => m.id === id)?.n ?? ''
  if (k !== 'cortes' && jaFeita(k as ParteEdicao, v)) return 'Já está no vídeo: fica como está'
  switch (k) {
    case 'cortes':
      return v.transcrever || v.decupar ? 'Transcreve e tira erros, repetições e silêncios' : 'Já feitos'
    case 'audio':
      return p.audio.estilo === 'auto' ? 'O que a sua gravação pede' : junta(ESTILOS_AUDIO[p.audio.estilo as EstiloPronto]?.n, ESTILOS_AUDIO[p.audio.estilo as EstiloPronto]?.d)
    case 'voz':
      return p.audio.voz === 'precisa' ? 'Só se a gravação tiver muito barulho ou eco' : 'Separa a sua voz do barulho'
    case 'trilha':
      return junta(CLIMAS[p.trilha.clima as keyof typeof CLIMAS]?.n, 'criada para este vídeo')
    case 'abertura':
      return junta(modelo(p.abertura.modelo), p.abertura.seg + ' s', p.abertura.lugar === 'gancho' && 'depois da primeira fala', p.abertura.titulo && '“' + p.abertura.titulo + '”')
    case 'encerramento':
      return junta(modelo(p.encerramento.modelo), p.encerramento.seg + ' s', '“' + (p.encerramento.titulo || textosDe(p.encerramento.modelo)[0]) + '”')
    case 'minhas': {
      const total = p.minhas.ids.length
      if (!total) return 'Escolha quais entram no vídeo'
      const { longas, curtas } = minhasNoVideo(p.minhas, v)
      const n = longas.length + curtas.length || total
      return junta(n < total ? n + ' das suas ' + total + ' mídias' : n + (n > 1 ? ' mídias' : ' mídia'), p.minhas.cobrir ? 'cobrindo quase o vídeo todo' : 'nos momentos certos')
    }
    case 'midias':
      return junta(nomeMidias(p.midias.n), ESTILOS_MIDIA.find((e) => e.id === p.midias.estilo)?.nome, souAdmin() && MOTOR_IMAGEM.nome)
    case 'motions': {
      const { alvo, im } = contaDosMotions(p, v)
      return junta('Cerca de ' + alvo + (im ? ', ' + im.n + ' de impacto' : ''), p.motions.doModelo ? 'template com a cara do modelo' : 'template ' + (todosKits().find((x) => x.id === p.motions.template)?.n ?? ''))
    }
    case 'legendas':
      return junta(ESTILOS_LEG.find((e) => e.id === p.legendas.estilo)?.n, TAM[p.legendas.tam], LUGAR[p.legendas.lugar])
    case 'miniatura':
      return junta('Estilo ' + (ESTILOS_MINI.find((e) => e.id === p.miniatura.estilo)?.nome ?? ''), p.miniatura.titulo && '“' + p.miniatura.titulo + '”')
  }
}

const ORDEM: ItemPlano[] = ['cortes', 'audio', 'voz', 'trilha', 'abertura', 'minhas', 'midias', 'motions', 'legendas', 'encerramento', 'miniatura']
/** pede = o tipo de vídeo pede as gravações da pessoa: a linha delas aparece mesmo sem nenhuma escolhida. */
export const linhasDoPlano = (p: PlanoEdicao, v: ContaVideo, pede = false): LinhaPlano[] =>
  ORDEM.filter((k) => k !== 'minhas' || pede || p.minhas.usar || p.minhas.ids.length > 0).map((k) => ({
    k,
    n: NOMES[k],
    d: detalheDe(k, p, v),
    custo: k === 'audio' ? { usd: 0, max: 0 } : k === 'motions' ? somaCustos(custoDe('motions', p, v), custoDe('template', p, v)) : custoDe(k, p, v),
    on: k === 'cortes' || k === 'audio' || jaFeita(k, v) || ligada(p, k),
    chave: k !== 'cortes' && k !== 'audio' && !jaFeita(k, v),
  }))
