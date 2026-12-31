// As peças de quem monta um motion à mão, no criador (CriarMotion.tsx) e no editor dele (EditorMotion.tsx): o tipo, em cartões que já
// mostram o motion pronto com as palavras da pessoa e no visual do template, e a duração.
import { useEffect, useRef, useState } from 'react'
import type { FichaKit } from '../core/kits'
import { MO_CATS, MO_IDS, MO_TPL, moFmt, type Campos, type TplId } from '../core/motion'
import { Traco } from './ControleVoz'
import { MiniTipo, useKitPronto } from './MiniMotion'
import './criarMotion.css'

const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const IC_BRILHO = 'M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9zM18.5 15.5v5M16 18h5'

/**
 * Os tipos em cartões: primeiro os que combinam com o texto e, nas outras abas, todos por assunto. Um clique escolhe; dois já criam
 * (criar).
 */
export function TiposMotion({ sugeridos, atual, campos, kit, dela, escolher, criar }: {
  sugeridos: TplId[]
  atual: TplId
  /** Os textos da pessoa no tipo (o mesmo objeto enquanto eles não mudam). */
  campos: (k: TplId) => Campos
  kit: FichaKit
  /** O motion que ela fez do zero, com o desenho dele: é o primeiro cartão. */
  dela?: FichaKit
  escolher: (k: TplId) => void
  criar?: () => void
}) {
  const [aba, setAba] = useState('sug')
  // um tipo escolhido fora das sugestões entra na frente delas, e fica ali
  const [extra, setExtra] = useState<TplId | null>(null)
  if (atual !== extra && !sugeridos.includes(atual)) setExtra(atual)
  const pronto = useKitPronto(kit)
  const prontoDela = useKitPronto(dela ?? kit)
  const rol = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (rol.current) rol.current.scrollTop = 0
  }, [aba])
  const lista = aba === 'sug' ? (extra && extra !== 'lv' && !sugeridos.includes(extra) ? [extra, ...sugeridos] : sugeridos) : (MO_CATS.find((x) => x[0] === aba)?.[2] ?? MO_IDS)
  const ks: TplId[] = dela && (aba === 'sug' || aba === 'todos') ? ['lv', ...lista] : lista
  const chip = (id: string, nome: string, dica?: string) => (
    <button key={id} type="button" aria-pressed={aba === id} title={dica} onClick={() => setAba(id)}>
      {id === 'sug' && <Traco d={IC_BRILHO} />}
      {nome}
    </button>
  )
  return (
    <div className="crtipos">
      <div className="mecats" role="group" aria-label="Tipos de motion" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
        {chip('sug', 'Combinam', 'Os que combinam com o texto marcado')}
        {MO_CATS.map(([id, n, xs]) => chip(id, n, xs.map((x) => MO_TPL[x].n).join(', ')))}
        {chip('todos', 'Todos')}
      </div>
      <div className="merol" ref={rol}>
        <div className="megrade crgrade" role="radiogroup" aria-label="Tipo do motion">
          {ks.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={t === atual} title={MO_TPL[t].n + ' · ' + MO_TPL[t].uso + (criar ? '\nDois cliques já criam' : '')} onClick={() => escolher(t)} onDoubleClick={criar}>
              <MiniTipo kit={t === 'lv' ? (dela ?? kit) : kit} tpl={t} pronto={t === 'lv' ? prontoDela : pronto} campos={campos(t)} alto={200} />
              <b>{MO_TPL[t].n}</b>
              <i aria-hidden="true">
                <Traco d={IC_CERTO} />
              </i>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

const MIN = 0.5
const MAX = 30
/** Os segundos do motion: − e + andam de meio em meio, e o número também aceita digitar. Sem valor (null ou apagado), vale o padrao. */
export function Segundos({ valor, padrao, dica, mudar }: { valor: number | null; padrao: number; dica: string; mudar: (v: number | null) => void }) {
  const v = valor ?? padrao
  const [txt, setTxt] = useState<string | null>(null)
  const passo = (d: 1 | -1) => {
    // (o próximo meio segundo a partir do número que aparece, com uma casa)
    const n = d > 0 ? Math.floor(v * 2 + 1.1) / 2 : Math.ceil(v * 2 - 1.1) / 2
    mudar(Math.min(MAX, Math.max(MIN, n)))
  }
  const gravar = () => {
    setTxt(null)
    if (txt == null || txt === moFmt(v)) return
    const n = parseFloat(txt.replace(',', '.'))
    mudar(isFinite(n) && n > 0 ? Math.min(MAX, Math.max(MIN, n)) : null)
  }
  return (
    <div className={'crseg' + (valor == null ? ' auto' : '')} title={dica}>
      <button type="button" aria-label="Meio segundo a menos" disabled={v <= MIN} onClick={() => passo(-1)}>
        <Traco d="M6 12h12" />
      </button>
      <label>
        <input
          type="text"
          inputMode="decimal"
          aria-label="Duração em segundos"
          value={txt ?? moFmt(v)}
          onFocus={(e) => (setTxt(moFmt(v)), e.currentTarget.select())}
          onChange={(e) => setTxt(e.target.value)}
          onBlur={gravar}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              setTxt(null)
              passo(e.key === 'ArrowUp' ? 1 : -1)
            }
          }}
        />
        <span>s</span>
      </label>
      <button type="button" aria-label="Meio segundo a mais" disabled={v >= MAX} onClick={() => passo(1)}>
        <Traco d="M12 6v12M6 12h12" />
      </button>
    </div>
  )
}
