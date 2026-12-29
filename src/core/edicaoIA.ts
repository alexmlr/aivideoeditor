// "Editar o vídeo todo com Zivo IA" (Upload): o plano da edição, com o que a IA decidiu para cada etapa. Aqui ele é lido da resposta (o que
// vier fora do formato cai no padrão), montado sem IA quando ela não responde e comparado com o anterior, para refazer só o que mudou.
// A conta é de src/editor/custoEdicao.ts; quem executa é src/editor/editarTudo.ts.

/** O que o plano liga e desliga. A transcrição, os cortes e o tratamento da voz no computador são de todo vídeo. */
export const PARTES = ['voz', 'trilha', 'abertura', 'encerramento', 'midias', 'motions', 'legendas', 'miniatura'] as const
/** Mais as mídias da própria pessoa: quem as escolhe é ela, a IA só fica sabendo quantas são. */
export const TODAS = ['minhas', ...PARTES] as const
export type ParteEdicao = (typeof TODAS)[number]

/** A voz separada do barulho pela IA: nunca, só se a gravação precisar ou sempre. */
export const VOZ_IA = ['nunca', 'precisa', 'sempre'] as const
/** A abertura entra no começo ou depois da primeira fala (o gancho). */
export const LUGARES_ABRE = ['comeco', 'gancho'] as const
export const TIPOS_MIDIA = ['imagem', 'video'] as const
export const NIVEIS_MIDIA = ['economico', 'padrao', 'melhor'] as const
export const QUANTOS = ['poucos', 'medida', 'muitos'] as const
export const TAMANHOS_LEG = ['pequena', 'media', 'grande'] as const
export const LUGARES_LEG = ['baixo', 'meio', 'alto'] as const

/** Quantas mídias a IA põe num vídeo, no máximo (o limite de planejar-midias). */
export const MAX_MIDIAS = 12
/** Quantos segundos uma abertura ou um encerramento pode ter aqui. */
const SEG = { abre: [2, 8], fecha: [3, 10] } as const

/** As listas de onde a IA escolhe: vêm do que o editor tem hoje (src/editor/catalogoIA.ts). */
export interface OpcoesEdicao {
  audio: string[]
  climas: string[]
  abre: string[]
  fecha: string[]
  climasAbre: string[]
  estilosMidia: string[]
  templates: string[]
  legendas: string[]
  miniaturas: string[]
}

export interface PlanoEdicao {
  /** Numa linha: que vídeo vai sair. */
  resumo: string
  /** O que as outras IAs precisam saber do vídeo: o público, o tom, o que mostrar e o que evitar. */
  sobre: string
  audio: { estilo: string; voz: (typeof VOZ_IA)[number] }
  trilha: { usar: boolean; clima: string; pedido: string }
  /** Sem título, a IA escreve um depois de ler a fala. */
  abertura: { usar: boolean; modelo: string; titulo: string; sub: string; clima: string; lugar: (typeof LUGARES_ABRE)[number]; seg: number }
  encerramento: { usar: boolean; modelo: string; titulo: string; sub: string; seg: number }
  /** As mídias da pessoa (ids de Minhas mídias): nos momentos certos ou cobrindo quase o vídeo todo (um jogo, a tela gravada). */
  minhas: { usar: boolean; ids: string[]; cobrir: boolean }
  /** As criadas com IA. */
  midias: { usar: boolean; tipo: (typeof TIPOS_MIDIA)[number]; n: number; estilo: string; nivel: (typeof NIVEIS_MIDIA)[number] }
  /**
   * doModelo = um template novo com a cara do vídeo de referência; se não der, vale o `template` (o mais parecido). impacto = além dos outros, uma
   * cena de tela cheia em cada ponto alto do vídeo (motionCena.ts).
   */
  motions: { usar: boolean; template: string; doModelo: boolean; quanto: (typeof QUANTOS)[number]; impacto: boolean }
  legendas: { usar: boolean; estilo: string; tam: (typeof TAMANHOS_LEG)[number]; lugar: (typeof LUGARES_LEG)[number] }
  miniatura: { usar: boolean; titulo: string; estilo: string }
  /** As cores da pessoa (a abertura, o encerramento e o destaque das legendas); null = as do template. */
  cores: [string, string] | null
  /** O que mais importa neste vídeo, em ordem: quando o valor autorizado não dá para tudo, cai do fim para o começo. */
  prioridade: ParteEdicao[]
  /** Os quadros do vídeo de referência que melhor mostram os gráficos dele. */
  quadros: number[]
}

/**
 * O formato da resposta, que o editor manda junto: a função do servidor só o transforma em JSON Schema. Uma lista é "uma destas
 * opções"; { $lista } é "várias destas opções"; um objeto é um grupo de campos.
 */
export type Forma = 'texto' | 'simnao' | 'inteiro' | 'inteiros' | readonly string[] | { $lista: readonly string[] } | { [campo: string]: Forma }
export const formaDoPlano = (op: OpcoesEdicao): Forma => ({
  resumo: 'texto',
  sobre: 'texto',
  audio: { estilo: op.audio, voz_ia: VOZ_IA },
  trilha: { usar: 'simnao', clima: op.climas, pedido: 'texto' },
  abertura: { usar: 'simnao', modelo: op.abre, titulo: 'texto', sub: 'texto', clima: op.climasAbre, lugar: LUGARES_ABRE, segundos: 'inteiro' },
  // (o texto do fim a IA escreve sempre; o da abertura, o aplicativo escreve depois de ouvir o vídeo. Por isso os nomes são outros)
  encerramento: { usar: 'simnao', modelo: op.fecha, convite: 'texto', apoio: 'texto', segundos: 'inteiro' },
  midias: { usar: 'simnao', tipo: TIPOS_MIDIA, quantas: 'inteiro', estilo: op.estilosMidia, nivel: NIVEIS_MIDIA },
  motions: { usar: 'simnao', template: op.templates, do_modelo: 'simnao', quanto: QUANTOS, impacto: 'simnao' },
  legendas: { usar: 'simnao', estilo: op.legendas, tamanho: TAMANHOS_LEG, lugar: LUGARES_LEG },
  miniatura: { usar: 'simnao', titulo: 'texto', estilo: op.miniaturas },
  cor1: 'texto',
  cor2: 'texto',
  prioridade: { $lista: PARTES },
  quadros: 'inteiros',
})

const limitar = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const linha = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max).trim() : '')
const grupo = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
/** A opção da lista (sem ligar para maiúsculas); fora dela, a de antes. */
const uma = <T extends string>(x: unknown, lista: readonly T[], senao: T): T => {
  const v = typeof x === 'string' ? x.trim().toLowerCase() : ''
  return lista.find((o) => o.toLowerCase() === v) ?? senao
}
const sim = (x: unknown, senao: boolean) => (typeof x === 'boolean' ? x : senao)
const inteiro = (x: unknown, a: number, b: number, senao: number) => (typeof x === 'number' && Number.isFinite(x) ? limitar(Math.round(x), a, b) : senao)
const HEX = /^#[0-9a-f]{6}$/i
/** As partes na ordem dada, sem repetir, e as que faltaram no fim (na ordem de sempre). O que a pessoa trouxe vem antes de tudo. */
export function emOrdem(x: unknown): ParteEdicao[] {
  const ditas = (Array.isArray(x) ? x : []).map((v) => uma<ParteEdicao>(v, PARTES, '' as ParteEdicao)).filter(Boolean)
  return [...new Set<ParteEdicao>(['minhas', ...ditas, ...ORDEM])]
}
/** O que vale mais num vídeo de alguém falando, quando a IA não diz. */
const ORDEM: ParteEdicao[] = ['motions', 'midias', 'legendas', 'trilha', 'miniatura', 'abertura', 'voz', 'encerramento']

/** Quantas mídias ficam bem num vídeo de `dur` segundos: em pé, uma a cada 7 s; deitado, uma a cada 20 s. */
export const midiasBoas = (dur: number, vertical: boolean) => limitar(Math.round(dur / (vertical ? 7 : 20)), 2, MAX_MIDIAS)

/** O plano de sempre, sem IA: o que costuma ficar bom em cada formato. */
export function planoPadrao(op: OpcoesEdicao, v: { dur: number; vertical: boolean }): PlanoEdicao {
  const tem = (lista: string[], ...ids: string[]) => ids.find((i) => lista.includes(i)) ?? lista[0] ?? ''
  const curto = v.vertical || v.dur < 90
  return {
    resumo: v.vertical ? 'Um vídeo em pé, rápido e com legenda grande' : 'Um vídeo limpo, com abertura, motions e imagens nos momentos certos',
    sobre: '',
    audio: { estilo: 'auto', voz: 'precisa' },
    trilha: { usar: true, clima: tem(op.climas, curto ? 'animada' : 'inspiradora'), pedido: '' },
    abertura: { usar: !v.vertical, modelo: tem(op.abre, 'cinetica'), titulo: '', sub: '', clima: tem(op.climasAbre, 'modelo'), lugar: 'comeco', seg: curto ? 3 : 4 },
    encerramento: { usar: !curto, modelo: tem(op.fecha, 'inscreva'), titulo: '', sub: '', seg: 6 },
    minhas: { usar: false, ids: [], cobrir: false },
    midias: { usar: true, tipo: 'imagem', n: midiasBoas(v.dur, v.vertical), estilo: tem(op.estilosMidia, 'realista'), nivel: 'padrao' },
    motions: { usar: true, template: op.templates[0] ?? '', doModelo: false, quanto: 'medida', impacto: curto },
    legendas: { usar: v.vertical, estilo: tem(op.legendas, v.vertical ? 'palavra' : 'classica'), tam: 'media', lugar: 'baixo' },
    miniatura: { usar: true, titulo: '', estilo: tem(op.miniaturas, 'impacto') },
    cores: null,
    prioridade: emOrdem([]),
    quadros: [],
  }
}

/** O plano da resposta da IA. O que faltar ou vier fora das opções fica como no `base`. null = não é um plano. */
export function lerPlano(x: unknown, op: OpcoesEdicao, base: PlanoEdicao): PlanoEdicao | null {
  const j = grupo(x)
  if (!['audio', 'abertura', 'midias', 'motions', 'legendas'].some((k) => Object.keys(grupo(j[k])).length)) return null
  const [au, tr, ab, en, mi, mo, le, mn] = [j.audio, j.trilha, j.abertura, j.encerramento, j.midias, j.motions, j.legendas, j.miniatura].map(grupo)
  const [c1, c2] = [linha(j.cor1, 9), linha(j.cor2, 9)]
  const n = inteiro(mi.quantas, 0, MAX_MIDIAS, base.midias.n)
  return {
    resumo: linha(j.resumo, 160) || base.resumo,
    sobre: linha(j.sobre, 1200) || base.sobre,
    audio: { estilo: uma(au.estilo, op.audio, base.audio.estilo), voz: uma(au.voz_ia, VOZ_IA, base.audio.voz) },
    trilha: { usar: sim(tr.usar, base.trilha.usar), clima: uma(tr.clima, op.climas, base.trilha.clima), pedido: linha(tr.pedido, 240) },
    abertura: {
      usar: sim(ab.usar, base.abertura.usar),
      modelo: uma(ab.modelo, op.abre, base.abertura.modelo),
      titulo: linha(ab.titulo, 70),
      sub: linha(ab.sub, 70),
      clima: uma(ab.clima, op.climasAbre, base.abertura.clima),
      lugar: uma(ab.lugar, LUGARES_ABRE, base.abertura.lugar),
      seg: inteiro(ab.segundos, SEG.abre[0], SEG.abre[1], base.abertura.seg),
    },
    encerramento: {
      usar: sim(en.usar, base.encerramento.usar),
      modelo: uma(en.modelo, op.fecha, base.encerramento.modelo),
      titulo: linha(en.convite, 70),
      sub: linha(en.apoio, 70),
      seg: inteiro(en.segundos, SEG.fecha[0], SEG.fecha[1], base.encerramento.seg),
    },
    minhas: base.minhas,
    // (nenhuma mídia é o mesmo que não usar)
    midias: {
      usar: sim(mi.usar, base.midias.usar) && n > 0,
      tipo: uma(mi.tipo, TIPOS_MIDIA, base.midias.tipo),
      n: n || base.midias.n,
      estilo: uma(mi.estilo, op.estilosMidia, base.midias.estilo),
      nivel: uma(mi.nivel, NIVEIS_MIDIA, base.midias.nivel),
    },
    motions: {
      usar: sim(mo.usar, base.motions.usar),
      template: uma(mo.template, op.templates, base.motions.template),
      doModelo: sim(mo.do_modelo, false),
      quanto: uma(mo.quanto, QUANTOS, base.motions.quanto),
      impacto: sim(mo.impacto, base.motions.impacto),
    },
    legendas: {
      usar: sim(le.usar, base.legendas.usar),
      estilo: uma(le.estilo, op.legendas, base.legendas.estilo),
      tam: uma(le.tamanho, TAMANHOS_LEG, base.legendas.tam),
      lugar: uma(le.lugar, LUGARES_LEG, base.legendas.lugar),
    },
    miniatura: { usar: sim(mn.usar, base.miniatura.usar), titulo: linha(mn.titulo, 60), estilo: uma(mn.estilo, op.miniaturas, base.miniatura.estilo) },
    cores: HEX.test(c1) && HEX.test(c2) && c1.toLowerCase() !== c2.toLowerCase() ? [c1.toLowerCase(), c2.toLowerCase()] : null,
    prioridade: emOrdem(j.prioridade),
    quadros: [...new Set((Array.isArray(j.quadros) ? j.quadros : []).filter((q): q is number => Number.isInteger(q) && (q as number) > 0))].slice(0, 3),
  }
}

/** O plano no formato da resposta, para a IA saber o que está valendo quando a pessoa pede uma mudança. */
export const planoParaIA = (p: PlanoEdicao) => ({
  resumo: p.resumo,
  sobre: p.sobre,
  audio: { estilo: p.audio.estilo, voz_ia: p.audio.voz },
  trilha: { ...p.trilha },
  abertura: { usar: p.abertura.usar, modelo: p.abertura.modelo, titulo: p.abertura.titulo, sub: p.abertura.sub, clima: p.abertura.clima, lugar: p.abertura.lugar, segundos: p.abertura.seg },
  encerramento: { usar: p.encerramento.usar, modelo: p.encerramento.modelo, convite: p.encerramento.titulo, apoio: p.encerramento.sub, segundos: p.encerramento.seg },
  midias: { usar: p.midias.usar, tipo: p.midias.tipo, quantas: p.midias.n, estilo: p.midias.estilo, nivel: p.midias.nivel },
  motions: { usar: p.motions.usar, template: p.motions.template, do_modelo: p.motions.doModelo, quanto: p.motions.quanto, impacto: p.motions.impacto },
  legendas: { usar: p.legendas.usar, estilo: p.legendas.estilo, tamanho: p.legendas.tam, lugar: p.legendas.lugar },
  miniatura: { ...p.miniatura },
  cor1: p.cores?.[0] ?? '',
  cor2: p.cores?.[1] ?? '',
  prioridade: p.prioridade,
  quadros: p.quadros,
})

// ---------- ligar e desligar ----------

export const ligada = (p: PlanoEdicao, k: ParteEdicao): boolean => (k === 'voz' ? p.audio.voz !== 'nunca' : p[k].usar)
export function ligar(p: PlanoEdicao, k: ParteEdicao, on: boolean): PlanoEdicao {
  if (k === 'voz') return { ...p, audio: { ...p.audio, voz: on ? (p.audio.voz === 'nunca' ? 'precisa' : p.audio.voz) : 'nunca' } }
  return { ...p, [k]: { ...p[k], usar: on } }
}

// ---------- o que a pessoa escolheu nos cartões ----------

/** Antes de conversar com a IA, a pessoa já pode dizer o que quer. '' (ou null) = a IA escolhe; NAO = o vídeo fica sem isto. */
export interface Escolhas {
  /** O tipo de vídeo (src/editor/escolhasIA.ts): só orienta a IA. */
  tipo: string
  ritmo: '' | (typeof QUANTOS)[number]
  cores: [string, string] | null
  /** Um dos climas, e o que mais ela quer ouvir na música. */
  trilha: string
  pedido: string
  /** O template dos motions, ou MODELO (um novo, com a cara do vídeo de referência). */
  template: string
  /** Uma cena de tela cheia nos pontos altos do vídeo. */
  impacto: '' | 'sim' | 'nao'
  legendas: string
  lugar: '' | (typeof LUGARES_LEG)[number]
  /** De onde vêm as mídias: criadas pela IA, as da pessoa ou as duas. */
  origem: '' | 'ia' | 'minhas' | 'duas'
  /** O estilo das imagens e dos vídeos criados com IA, e qual dos dois. (NAO = o vídeo sem mídia nenhuma) */
  midias: string
  tipoMidia: '' | (typeof TIPOS_MIDIA)[number]
  /** As dela (ids de Minhas mídias; null = as que já estavam) e se cobrem quase o vídeo todo. */
  minhas: string[] | null
  cobrir: '' | 'sim' | 'nao'
}
export const NAO = 'nao'
export const MODELO = 'modelo'
export const SEM_ESCOLHAS: Escolhas = { tipo: '', ritmo: '', cores: null, trilha: '', pedido: '', template: '', impacto: '', legendas: '', lugar: '', origem: '', midias: '', tipoMidia: '', minhas: null, cobrir: '' }
/** De onde vêm as mídias, pelo que está escolhido: escolher uma mídia, um estilo ou um tipo já diz. ('' = a IA decide) */
export function origemDe(e: Pick<Escolhas, 'origem' | 'midias' | 'tipoMidia' | 'minhas'>): Escolhas['origem'] | typeof NAO {
  if (e.midias === NAO) return NAO
  if (e.origem) return e.origem
  const criar = !!(e.midias || e.tipoMidia)
  return e.minhas?.length ? (criar ? 'duas' : 'minhas') : criar ? 'ia' : ''
}

/** O plano com o que a pessoa escolheu no lugar do que a IA decidiu. O que ela escolheu é a última coisa a sair se o valor não der. */
export function comEscolhas(p: PlanoEdicao, e: Escolhas): PlanoEdicao {
  const usar = (x: string, de: boolean) => (x ? x !== NAO : de)
  const outro = (x: string, de: string) => (x && x !== NAO ? x : de)
  const pedido = e.pedido.trim()
  const origem = origemDe(e)
  const pediu: ParteEdicao[] = ['minhas', ...(e.trilha || pedido ? (['trilha'] as const) : []), ...(e.template || e.impacto === 'sim' ? (['motions'] as const) : []), ...(e.legendas ? (['legendas'] as const) : []), ...(origem === 'ia' || origem === 'duas' ? (['midias'] as const) : [])]
  return {
    ...p,
    trilha: { usar: usar(e.trilha, !!pedido || p.trilha.usar), clima: outro(e.trilha, p.trilha.clima), pedido: pedido || p.trilha.pedido },
    motions: {
      usar: usar(e.template, e.impacto === 'sim' || p.motions.usar),
      template: e.template === MODELO ? p.motions.template : outro(e.template, p.motions.template),
      doModelo: e.template && e.template !== NAO ? e.template === MODELO : p.motions.doModelo,
      quanto: e.ritmo || p.motions.quanto,
      impacto: e.impacto ? e.impacto === 'sim' : p.motions.impacto,
    },
    legendas: { ...p.legendas, usar: usar(e.legendas, p.legendas.usar), estilo: outro(e.legendas, p.legendas.estilo), lugar: e.lugar || p.legendas.lugar },
    minhas: { usar: origem ? origem === 'minhas' || origem === 'duas' : p.minhas.usar, ids: e.minhas ?? p.minhas.ids, cobrir: e.cobrir ? e.cobrir === 'sim' : p.minhas.cobrir },
    midias: { ...p.midias, usar: origem ? origem === 'ia' || origem === 'duas' : p.midias.usar, estilo: outro(e.midias, p.midias.estilo), tipo: e.tipoMidia || p.midias.tipo },
    cores: e.cores ?? p.cores,
    prioridade: [...p.prioridade.filter((k) => pediu.includes(k)), ...p.prioridade.filter((k) => !pediu.includes(k))],
  }
}
/** O contrário: o que está valendo no plano, para os cartões mostrarem. */
export const escolhasDoPlano = (p: PlanoEdicao): Escolhas => ({
  tipo: '',
  ritmo: p.motions.quanto,
  cores: p.cores,
  trilha: p.trilha.usar ? p.trilha.clima : NAO,
  pedido: p.trilha.pedido,
  template: !p.motions.usar ? NAO : p.motions.doModelo ? MODELO : p.motions.template,
  impacto: p.motions.impacto ? 'sim' : 'nao',
  legendas: p.legendas.usar ? p.legendas.estilo : NAO,
  lugar: p.legendas.lugar,
  origem: p.minhas.usar ? (p.midias.usar ? 'duas' : 'minhas') : p.midias.usar ? 'ia' : '',
  midias: p.midias.usar || p.minhas.usar ? p.midias.estilo : NAO,
  tipoMidia: p.midias.tipo,
  minhas: p.minhas.ids,
  cobrir: p.minhas.cobrir ? 'sim' : 'nao',
})

// ---------- o que mudou ----------

/** O que refazer: as partes, o estilo do áudio e o visual dos motions (o template). */
export type Mudanca = ParteEdicao | 'audio' | 'template'
/** Outro template para os motions (não só as cores). */
export const outroTemplate = ({ motions: a }: PlanoEdicao, { motions: b }: PlanoEdicao) => a.template !== b.template || a.doModelo !== b.doModelo
/** O que mudou de um plano para o outro, na ordem em que se refaz. O que está desligado nos dois não conta. */
export function mudancas(a: PlanoEdicao, b: PlanoEdicao): Mudanca[] {
  const igual = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y)
  const parte = (k: Exclude<ParteEdicao, 'voz'>, ...mais: boolean[]) => (a[k].usar || b[k].usar) && (!igual(a[k], b[k]) || mais.some(Boolean))
  const cores = !igual(a.cores, b.cores)
  // (o visual dos motions também dá as cores da abertura, do encerramento e das legendas)
  const visual = outroTemplate(a, b)
  const out: Mudanca[] = []
  if (a.audio.estilo !== b.audio.estilo) out.push('audio')
  if (a.audio.voz !== b.audio.voz) out.push('voz')
  if (parte('trilha')) out.push('trilha')
  if (visual || (cores && a.motions.usar && b.motions.usar)) out.push('template')
  if (parte('abertura', cores, visual)) out.push('abertura')
  if (parte('encerramento', cores, visual)) out.push('encerramento')
  if (parte('minhas')) out.push('minhas')
  if (parte('midias')) out.push('midias')
  if (a.motions.usar !== b.motions.usar || (b.motions.usar && (a.motions.quanto !== b.motions.quanto || a.motions.impacto !== b.motions.impacto))) out.push('motions')
  if (parte('legendas', cores, visual)) out.push('legendas')
  if (parte('miniatura')) out.push('miniatura')
  return out
}
