// Motion no roteiro: o painel da fala marcada (duração, template, Ver, Criar agora, Desmarcar), a etiqueta ✦ de cada
// motion e o editor do motion aberto (textos, duração, template, posição, som, ±0,5 s, Ver, Remover, Concluir).
import { useEffect, useRef, useState } from 'react'
import { MO_CATS, MO_TPL, moFmt, moTplAuto, moUmaPalavra, ehTpl, type Motion, type Pedido } from '../core/motion'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { useTrechos } from './agora'
import { TextoMotion } from './MotionTexto'
import {
  criarDoRascunho, deslocarMotion, desmarcar, infoPedido, moIr, mudarMotion, mudarPedido, removerMotion, selecionarMotion, trocarTemplate,
  useMotion, verRascunho,
} from './motionEstado'

/** <option>s agrupados por categoria (selects de template). */
export function OpcoesTpl() {
  return (
    <>
      {MO_CATS.map(([id, n, ks]) => (
        <optgroup key={id} label={n}>
          {ks.map((k) => (
            <option key={k} value={k}>
              {MO_TPL[k].n}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}

const parar = (e: React.SyntheticEvent) => e.stopPropagation()

/** Campo numérico que só grava ao confirmar (sair do campo ou Enter), como o change do protótipo. */
function CampoNumero({ valor, aoMudar, ...resto }: { valor: number | ''; aoMudar: (txt: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [txt, setTxt] = useState(String(valor))
  const foco = useRef(false)
  useEffect(() => {
    if (!foco.current) setTxt(String(valor))
  }, [valor])
  return (
    <input
      type="number"
      {...resto}
      value={txt}
      onFocus={() => (foco.current = true)}
      onChange={(e) => setTxt(e.target.value)}
      onBlur={() => {
        foco.current = false
        aoMudar(txt)
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
    />
  )
}

/** Painel da fala marcada: o que foi selecionado, a duração (exata das palavras ou em segundos) e o template. */
/** fechar: na coluna do meio, o × que esconde o painel (a fala continua marcada; clicar em "marcado" reabre). */
export function PainelPedido({ it, p, fechar }: { it: Fala; p: Pedido; fechar?: () => void }) {
  useTrechos() // redesenha quando os trechos mudam (a duração das palavras depende deles)
  const inf = infoPedido(it, p)
  if (!inf) return null
  const uid = it.uid!
  return (
    <div className={'mped' + (fechar ? ' meio' : '')} onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      {fechar && (
        <div className="mpcab">
          <b>Fala marcada</b>
          <button type="button" className="mpx2" aria-label="Fechar o painel da fala marcada" title="Fechar (a fala continua marcada)" onClick={fechar}>
            ×
          </button>
        </div>
      )}
      <div className="mpt">
        {!fechar && '✦ Vai virar motion: '}
        <q>{inf.texto.length > 140 ? inf.texto.slice(0, 140) + '…' : inf.texto}</q>
      </div>
      <div className="mpc">
        <label>
          Duração{' '}
          <input
            type="number"
            min="0.5"
            max="30"
            step="0.1"
            placeholder={moFmt(inf.durPal)}
            value={p.dur != null && p.dur > 0 ? p.dur : ''}
            onChange={(e) => {
              const v = parseFloat(String(e.target.value).replace(',', '.'))
              mudarPedido(uid, { dur: isFinite(v) && v > 0 ? Math.min(30, v) : null })
            }}
          />{' '}
          s
        </label>
        <span className="mpx">{p.dur != null && p.dur > 0 ? 'digitada' : '= tempo exato das palavras (' + moFmt(inf.durPal) + ' s)'}</span>
        <label>
          Template{' '}
          <select
            value={p.tpl}
            onChange={(e) => {
              const v = e.target.value
              mudarPedido(uid, { tpl: ehTpl(v) ? v : 'auto' })
              verRascunho(uid)
            }}
          >
            <option value="auto">Automático (prévia: {MO_TPL[moTplAuto(inf)].n})</option>
            <OpcoesTpl />
          </select>
        </label>
        <button type="button" className="ver" onClick={() => verRascunho(uid)}>
          ▶ Ver
        </button>
        <button type="button" className="ja" title="Cria o motion com o texto marcado, sem chamar a IA" onClick={() => criarDoRascunho(uid)}>
          ✓ Criar agora
        </button>
        <button type="button" className="rm" onClick={() => desmarcar(uid)}>
          Desmarcar
        </button>
      </div>
    </div>
  )
}

/** Etiqueta ✦ do motion na fala: abre (ou fecha) o editor dele. */
export function EtiquetaMotion({ m, on }: { m: Motion; on: boolean }) {
  return (
    <button
      type="button"
      className={'mtag' + (on ? ' on' : '')}
      title="Editar este motion"
      onMouseDown={parar}
      onClick={(e) => {
        e.stopPropagation()
        selecionarMotion(m.id, true)
      }}
    >
      ✦ {MO_TPL[m.tpl].n}
    </button>
  )
}

export function EditorMotion({ m }: { m: Motion }) {
  const { ranges, edDur } = useTrechos()
  const T = MO_TPL[m.tpl]
  const campo = (k: string, v: string) => mudarMotion(m.id, (x) => ({ campos: { ...x.campos, [k]: v } }))
  useEffect(() => {
    // o editor aberto aparece inteiro na lista
    document.querySelector('.rot .medit')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [m.id])
  return (
    <div className="medit" onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      <div className="eh">
        <span>{T.n}</span>
        <span>entra em {moFmt(src2ed(ranges, edDur, m.srcT))} s do vídeo editado</span>
      </div>
      {T.campos.map(([k, lab, multi]) => (
        <label key={k}>
          {lab}
          {multi ? (
            <textarea className="mtexto" rows={4} value={m.campos[k] || ''} onChange={(e) => campo(k, e.target.value)} />
          ) : m.tpl === 'let' && k === 'texto' ? (
            // Lettering: uma palavra só — não deixa digitar espaço e, ao colar várias, fica a palavra-chave
            <input
              type="text"
              placeholder="uma palavra"
              value={m.campos[k] || ''}
              onKeyDown={(e) => e.key === ' ' && e.preventDefault()}
              onChange={(e) => {
                const v = e.target.value
                campo(k, /\s/.test(v.trim()) ? moUmaPalavra(v) : v.replace(/\s/g, ''))
              }}
            />
          ) : (
            // uma linha só (Enter não quebra), mas a caixa cresce quando o texto é longo
            <textarea
              className="mtexto um"
              rows={2}
              value={m.campos[k] || ''}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              onChange={(e) => campo(k, e.target.value.replace(/\s*\n\s*/g, ' '))}
            />
          )}
        </label>
      ))}
      <TextoMotion m={m} />
      <div className="two">
        <label>
          Duração (s)
          <CampoNumero
            min="0.5"
            max="30"
            step="0.1"
            valor={Math.round(m.dur * 100) / 100}
            aoMudar={(txt) => {
              const v = parseFloat(String(txt).replace(',', '.'))
              mudarMotion(m.id, { dur: Math.min(30, Math.max(0.5, isFinite(v) ? v : T.dur)) })
            }}
          />
        </label>
        <label>
          Template
          <select value={m.tpl} onChange={(e) => ehTpl(e.target.value) && trocarTemplate(m.id, e.target.value)}>
            <OpcoesTpl />
          </select>
        </label>
        {T.pos && (
          <label>
            {m.tpl === 'co' ? 'Texto do lado' : 'Posição'}
            <select value={m.campos.pos === 'dir' ? 'dir' : 'esq'} onChange={(e) => campo('pos', e.target.value)}>
              <option value="esq">Esquerda</option>
              <option value="dir">Direita</option>
            </select>
          </label>
        )}
        <label className="msom">
          <input type="checkbox" checked={m.som !== false} onChange={(e) => mudarMotion(m.id, { som: e.target.checked ? undefined : false })} /> Efeito sonoro
        </label>
      </div>
      <div className="acts">
        <button type="button" onClick={() => deslocarMotion(m.id, -0.5)}>
          ◀ 0,5 s antes
        </button>
        <button type="button" onClick={() => deslocarMotion(m.id, 0.5)}>
          0,5 s depois ▶
        </button>
        <button
          type="button"
          onClick={() => {
            useMotion.setState({ prevTpl: null })
            moIr(Math.max(0, m.srcT - 0.4), true)
          }}
        >
          ▶ Ver no preview
        </button>
        <button type="button" className="rm" onClick={() => removerMotion(m.id)}>
          Remover
        </button>
        <button type="button" onClick={() => useMotion.setState({ sel: null })}>
          Concluir
        </button>
      </div>
    </div>
  )
}
