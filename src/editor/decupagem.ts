// Decupagem com IA. O navegador monta o texto dos trechos (igual ao claudeDecupar do protótipo) e manda para a função
// "decupar" do Supabase, que tem as instruções, o formato e a chave; a resposta vem em streaming (NDJSON).
import type { Decupagem } from '../core/montar'
import { guiaRoteiro, topicosDo } from '../core/roteiroTopicos'
import type { Trecho } from '../core/tipos'
import type { PontoComparacao } from '../core/validacao'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import { fmtDur } from './formato'
import { semMarcas } from './papel'
import { SemChave } from './transcricao'

export interface ContextoPedido {
  fontes: { name: string; off: number; dur?: number }[]
  idioma: string
  falantes: number
  roteiro: string
}

/** Mensagem para a IA: um trecho por linha ("id [início–fim] (falante) texto"); com várias partes, cabeçalho por parte e tempo local. */
export function montarPedido(segs: Trecho[], c: ContextoPedido): string {
  const multi = c.fontes.length > 1
  let pAnt: number | null | undefined = null
  const linhas = segs
    .map((s) => {
      const f = multi && s.parte != null ? c.fontes[s.parte] : null
      const off = f ? f.off : 0
      const cab = multi && s.parte !== pAnt ? '--- Parte ' + (s.parte! + 1) + ' (' + f!.name + ') ---\n' : ''
      pAnt = s.parte
      return cab + s.id + ' [' + fmtDur(s.start - off) + '–' + fmtDur(s.end - off) + ']' + (s.spk ? ' (' + s.spk + ')' : '') + ' ' + s.text
    })
    .join('\n')
  const rt = c.roteiro.trim()
  const vid = c.fontes[0]
  return (
    (multi
      ? 'Vídeo gravado em ' + c.fontes.length + ' partes (arquivos separados, na ordem abaixo; uma fala pode ter sido regravada em outra parte): ' +
        c.fontes.map((f, i) => 'Parte ' + (i + 1) + ' = ' + f.name + ' (' + fmtDur(f.dur) + ')').join('; ') +
        '\n'
      : '') +
    'Vídeo: ' + (vid ? vid.name : '') + ' · duração ' + fmtDur(c.fontes.reduce((a, f) => a + (f.dur || 0), 0)) +
    ' · idioma ' + c.idioma + ' · pessoas falando: ' + c.falantes +
    '\n\nTrechos:\n' + linhas +
    '\n\n' + (rt ? guiaRoteiro(rt) : 'Roteiro: não enviado. Devolva "comparacao" vazia.')
  )
}

/** Chama a IA e devolve a decupagem. `aoProgredir` recebe 0–95 conforme o texto chega. */
export async function decupar(segs: Trecho[], c: ContextoPedido, aoProgredir: (p: number) => void): Promise<Decupagem> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const r = await fetch(SUPABASE_URL + '/functions/v1/decupar', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + token,
      apikey: SUPABASE_CHAVE_PUBLICA,
    },
    body: JSON.stringify({ pedido: montarPedido(segs, c), ...projetoAtual() }),
  })
  if (!r.ok) {
    const corpo: { erro?: string; codigo?: string } = await r.json().catch(() => ({}))
    const msg = semMarcas(corpo.erro || 'A decupagem respondeu ' + r.status + '.')
    if (corpo.codigo === 'sem_chave') throw new SemChave(msg)
    throw new Error(msg)
  }
  const leitor = r.body!.getReader()
  const dec = new TextDecoder()
  const esperado = Math.max(1500, segs.length * 30)
  let buf = ''
  let txt = ''
  let fim: string | null = null
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (!l) continue
      const ev = JSON.parse(l) as { t?: string; reinicia?: boolean; fim?: string; custo?: number; erro?: string }
      if (ev.erro) throw new Error(semMarcas(ev.erro))
      if (ev.reinicia) txt = ''
      if (ev.t) {
        txt += ev.t
        aoProgredir(Math.min(95, (txt.length / esperado) * 100))
      }
      if (ev.fim) {
        fim = ev.fim
        somarCustoIA(ev.custo)
      }
    }
  }
  if (!fim) throw new Error('A conexão com a decupagem caiu antes do fim. Clique em Tentar de novo.')
  if (fim === 'refusal') throw new Error('A Zivo IA recusou o pedido.')
  if (fim === 'max_tokens') throw new Error('A resposta da Zivo IA ficou longa demais.')
  try {
    return JSON.parse(txt)
  } catch {
    throw new Error('A resposta da Zivo IA não veio em JSON válido.')
  }
}

// ---------- decupagem de exemplo (só no desenvolvimento, sem gastar créditos) ----------

const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const MULETA = /^(então|tipo|né|assim|é|bom|olha)[,.]?\s/i

/**
 * Decupagem falsa, mas com o mesmo formato da IA: corta a tomada anterior quando uma fala se repete (a última vale),
 * corta trechos que são só hesitação, avisa muletas no início e divide em blocos de tamanho parecido.
 */
export function decupagemExemplo(segs: Trecho[], roteiro = ''): Decupagem {
  const cortes: Decupagem['cortes'] = []
  const avisos: Decupagem['avisos'] = []
  const n = segs.map((s) => normal(s.text))
  segs.forEach((s, i) => {
    const pal = n[i].split(' ').filter(Boolean)
    const depois = n.slice(i + 1)
    const repetida = pal.length >= 4 && depois.some((d) => d.includes(pal.slice(-4).join(' ')))
    if (repetida) cortes.push({ trecho: s.id, motivo: 'tomada descartada' })
    else if (pal.length <= 8 && /\b(tipo|ne|deixa eu ver|e e)\b/.test(n[i])) cortes.push({ trecho: s.id, motivo: 'vício' })
    else {
      const m = s.text.match(MULETA)
      if (m) avisos.push({ trecho: s.id, texto: 'Cortar "' + m[0].trim() + '" do início.' })
    }
  })
  const cortados = new Set(cortes.map((c) => c.trecho))
  const mantidos = segs.filter((s) => !cortados.has(s.id))
  const nBlocos = Math.max(1, Math.min(7, Math.max(3, Math.round(mantidos.length / 4))))
  const NOMES = ['Abertura', 'Preparação', 'Passo a passo', 'Detalhes importantes', 'Conferência', 'Cuidados', 'Encerramento']
  const blocos: Decupagem['blocos'] = []
  for (let b = 0; b < nBlocos && mantidos.length; b++) {
    const s = mantidos[Math.floor((b * mantidos.length) / nBlocos)]
    if (!blocos.some((x) => x.primeiro_trecho === s.id)) blocos.push({ nome: NOMES[Math.round((b * (NOMES.length - 1)) / Math.max(1, nBlocos - 1))], primeiro_trecho: s.id })
  }
  const primeira = mantidos[0]?.text.replace(/[.!?…].*$/, '') || 'Vídeo'
  return {
    titulo: primeira.slice(0, 60),
    blocos,
    cortes,
    avisos,
    sugestoes: [],
    comparacao: roteiro.trim() ? comparacaoExemplo(segs, roteiro, cortados) : [],
  }
}

/**
 * Comparação falsa com o roteiro, no formato da IA (só no desenvolvimento): cada frase do roteiro é procurada nos
 * trechos mantidos. Sem nenhum parecido = "faltou"; parecido mas com palavras diferentes = "diverge"; trecho mantido
 * que nenhuma frase do roteiro cobre = "a_mais". No máximo 25 pontos, como a IA.
 */
export function comparacaoExemplo(segs: Trecho[], roteiro: string, cortados = new Set<number>()): PontoComparacao[] {
  const pal = (t: string) => normal(t).split(' ').filter(Boolean)
  const topicos = topicosDo(roteiro)
  if (topicos) return topicosExemplo(segs, topicos, pal)
  const frases = roteiro
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((f) => f.trim())
    .filter((f) => pal(f).length >= 3)
  const mantidos = segs.filter((x) => !cortados.has(x.id))
  const cobertos = new Set<number>()
  const out: PontoComparacao[] = []
  let ultimo = -1
  for (const f of frases) {
    const pf = new Set(pal(f))
    let melhor: Trecho | null = null
    let nota = 0
    for (const sg of mantidos) {
      const ps = pal(sg.text)
      const comum = ps.filter((w) => pf.has(w)).length
      const n = comum / Math.max(pf.size, ps.length, 1)
      if (n > nota) {
        nota = n
        melhor = sg
      }
    }
    if (!melhor || nota < 0.3) {
      out.push({ tipo: 'faltou', trecho: ultimo, roteiro: f, gravado: '', explicacao: 'Esta fala do roteiro não aparece na gravação.' })
      continue
    }
    cobertos.add(melhor.id)
    ultimo = melhor.id
    if (nota < 0.85) {
      // as palavras gravadas que não estão no roteiro (a primeira sequência delas, até 15)
      const ws = melhor.words.map((w) => w.t)
      const fora = ws.map((w) => !pf.has(normal(w)))
      const a = fora.indexOf(true)
      if (a < 0) continue
      let b = a
      while (b + 1 < ws.length && fora[b + 1] && b - a < 14) b++
      out.push({ tipo: 'diverge', trecho: melhor.id, roteiro: f, gravado: ws.slice(a, b + 1).join(' '), explicacao: 'A gravação usa palavras diferentes das do roteiro.' })
    }
  }
  for (const sg of mantidos) {
    if (cobertos.has(sg.id) || pal(sg.text).length < 4) continue
    out.push({ tipo: 'a_mais', trecho: sg.id, roteiro: '', gravado: sg.text, explicacao: 'Este trecho gravado não está no roteiro.' })
  }
  return out.slice(0, 25)
}

/** O mesmo quando o roteiro é uma lista de tópicos: as palavras principais de cada um são procuradas em todas as falas, pela raiz. */
function topicosExemplo(segs: Trecho[], topicos: string[], pal: (t: string) => string[]): PontoComparacao[] {
  const raiz = (p: string) => p.slice(0, 5)
  const faltou: PontoComparacao[] = []
  const metade: PontoComparacao[] = []
  let ultimo = -1
  for (const t of topicos) {
    const ps = pal(t).filter((p) => p.length > 3)
    const quais = (ps.length ? ps : pal(t)).map(raiz)
    const onde = segs.map((s) => ({ s, ws: s.words.filter((w) => quais.includes(raiz(normal(w.t)))) })).filter((x) => x.ws.length)
    const achadas = new Set(onde.flatMap((x) => x.ws.map((w) => raiz(normal(w.t)))))
    if (!onde.length) faltou.push({ tipo: 'faltou', trecho: ultimo, roteiro: t, gravado: '', explicacao: 'Nenhum trecho da gravação fala disto.' })
    else if (achadas.size < quais.length)
      metade.push({ tipo: 'diverge', trecho: onde[0].s.id, roteiro: t, gravado: onde[0].ws[0].t, explicacao: 'A gravação só cita o assunto, sem entrar nele.' })
    if (onde.length) ultimo = onde.at(-1)!.s.id
  }
  return [...faltou, ...metade]
}
