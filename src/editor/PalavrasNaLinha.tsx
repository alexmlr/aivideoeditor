// As palavras regravadas com IA, por cima da onda na linha do tempo do Tratamento da Voz: um pedaço roxo no lugar exato de
// cada uma, com a palavra na etiqueta. Clicar leva a agulha até ela e abre as versões em "Corrigir palavra".
import { useEffect, useMemo, useRef, useState } from 'react'
import { src2ed } from '../core/trechos'
import type { Intervalo } from '../core/tipos'
import { IconeIA } from './IconeIA'
import { usePalavraIA } from './palavraIA'
import { usePainelVoz } from './painelVoz'
import { palavrasNovas, type PalavraNova } from './palavrasNovas'
import { previaAtual } from './previa'
import { correcao } from './remendos'
import { useEditor } from './store'

/** A palavra sem a pontuação que vem colada nela. */
const nome = (p: PalavraNova) => p.txt.replace(/[.,;:!?…]+$/, '')
/** Largura da etiqueta (px): o ícone, as folgas e uns 6,6 px por letra. */
const largura = (txt: string) => 27 + Math.min(18, txt.length) * 6.6
/** Com a faixa alta (px), as etiquetas podem ficar em duas linhas. */
const ALTA = 100

function abrir(p: PalavraNova) {
  previaAtual.p?.irPara(p.s + 0.01, true)
  // (com a IA gravando outra, o painel fica como está)
  if (usePalavraIA.getState().fase === 'gravando') return
  usePainelVoz.setState({ ia: true, opcao: 'palavra' })
  usePalavraIA.setState({ feita: p.id, fase: '', erro: '' })
}

export function PalavrasNaLinha({ ranges, edDur }: { ranges: Intervalo[]; edDur: number }) {
  const items = useEditor((s) => s.items)
  const feita = usePalavraIA((s) => s.feita)
  const ref = useRef<HTMLDivElement>(null)
  const [{ larg, alta }, setTam] = useState({ larg: 0, alta: false })
  const novas = palavrasNovas(items)
  const tem = novas.length > 0
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setTam({ larg: el.clientWidth, alta: el.clientHeight >= ALTA }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [tem])
  // a etiqueta fica centrada na palavra, sem sair da faixa; quando não cabe ao lado da anterior, desce uma linha, e sem lugar
  // nenhum só aparece com o mouse em cima
  const marcas = useMemo(() => {
    const fins = alta ? [-Infinity, -Infinity] : [-Infinity]
    return novas.map((p) => {
      const a = src2ed(ranges, edDur, p.s)
      const b = src2ed(ranges, edDur, p.e)
      const de = (a / edDur) * larg
      const ate = (b / edDur) * larg
      const l = largura(nome(p))
      const lado = (de + ate) / 2 < l / 2 ? 'ini' : (de + ate) / 2 > larg - l / 2 ? 'fim' : ''
      const x = lado === 'ini' ? de : lado === 'fim' ? ate - l : (de + ate - l) / 2
      const linha = larg ? fins.findIndex((f) => x >= f + 4) : -1
      if (linha >= 0) fins[linha] = x + l
      return { p, a, b, classe: 'tnova' + (linha < 0 ? ' so' : linha ? ' l2' : '') + (lado && ' ' + lado) }
    })
  }, [novas, ranges, edDur, larg, alta])
  if (!tem) return null
  return (
    <div className="tnovas" ref={ref}>
      {marcas.map(({ p, a, b, classe }) => {
        const c = correcao(p.id)
        const era = c?.antes.slice(c.de, c.ate + 1).map((w) => w.t.trim()).join(' ')
        return (
          <button
            key={p.id + '@' + p.s}
            type="button"
            className={classe + (feita === p.id ? ' on' : '')}
            style={{ left: (a / edDur) * 100 + '%', width: ((b - a) / edDur) * 100 + '%' }}
            title={(era ? '"' + era + '" virou "' + nome(p) + '"' : '"' + nome(p) + '"') + ': regravada com Zivo IA. Clique para ver as versões'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => abrir(p)}
          >
            <span>
              <IconeIA />
              <b>{nome(p)}</b>
            </span>
          </button>
        )
      })}
    </div>
  )
}
