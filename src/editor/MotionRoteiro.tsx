// Motion no roteiro: o painel da fala marcada (duração, template, Ver, Criar agora, Desmarcar), a etiqueta ✦ de cada
// motion e o editor do motion aberto (textos, duração, template, posição, som, ±0,5 s, Ver, Remover, Concluir).
import { useEffect, useRef, useState } from 'react'
import { MO_CATS, MO_TPL, moFmt, moTplAuto, moUmaPalavra, ehTpl, type Motion, type Pedido } from '../core/motion'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { useTrechos } from './agora'
import { Traco } from './ControleVoz'
import { TextoMotion } from './MotionTexto'
import { Escolha } from './PecasMeio'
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

const IC_MOTION = 'M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16M4.5 4h5A1.5 1.5 0 0 1 11 5.5v2A1.5 1.5 0 0 1 9.5 9h-5A1.5 1.5 0 0 1 3 7.5v-2A1.5 1.5 0 0 1 4.5 4zM14 20h6'
const IC_MARCA = 'M4 7h9M4 12h6M4 17h9M14.5 14.5l5.5-6 2 2-5.5 6-2.8.8z'
const IC_VER = 'M7.5 5.5v13l11-6.5z'
const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const IC_SOM = 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11'
const IC_MUDO = 'M4 10v4h3l5 4V6l-5 4zM16 9.5l5 5M21 9.5l-5 5'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'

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

/**
 * Painel da fala marcada: o que foi selecionado, a duração (exata das palavras ou em segundos) e o template. fechar: na coluna
 * do meio, o × que esconde o painel (a fala continua marcada; clicar em "marcado" reabre).
 */
export function PainelPedido({ it, p, fechar }: { it: Fala; p: Pedido; fechar?: () => void }) {
  useTrechos() // redesenha quando os trechos mudam (a duração das palavras depende deles)
  const inf = infoPedido(it, p)
  if (!inf) return null
  const uid = it.uid!
  return (
    <div className="mped" onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      <header>
        <span className="blic">
          <Traco d={IC_MARCA} />
        </span>
        <div>
          <b>Fala marcada</b>
          <q>{inf.texto.length > 140 ? inf.texto.slice(0, 140) + '…' : inf.texto}</q>
        </div>
        {fechar && (
          <button type="button" className="mefecha" aria-label="Fechar o painel da fala marcada" title="Fechar (a fala continua marcada)" onClick={fechar}>
            <Traco d="M7 7l10 10M17 7L7 17" />
          </button>
        )}
      </header>
      <div className="mpcampos">
        <label className="mecampo" title={'Vazio: o tempo exato das palavras (' + moFmt(inf.durPal) + ' s)'}>
          <span>Duração (s)</span>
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
          />
        </label>
        <label className="mecampo">
          <span>Template</span>
          <select
            value={p.tpl}
            onChange={(e) => {
              const v = e.target.value
              mudarPedido(uid, { tpl: ehTpl(v) ? v : 'auto' })
              verRascunho(uid)
            }}
          >
            <option value="auto">Automático ({MO_TPL[moTplAuto(inf)].n})</option>
            <OpcoesTpl />
          </select>
        </label>
      </div>
      <footer>
        <button type="button" className="mebt" onClick={() => desmarcar(uid)}>
          Desmarcar
        </button>
        <button type="button" className="mebt" onClick={() => verRascunho(uid)}>
          <Traco d={IC_VER} />
          Ver
        </button>
        <button type="button" className="mebt cheio" title="Cria o motion com o texto marcado, sem chamar a IA" onClick={() => criarDoRascunho(uid)}>
          <Traco d={IC_CERTO} />
          Criar agora
        </button>
      </footer>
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
      <header>
        <span className="blic">
          <Traco d={IC_MOTION} />
        </span>
        <div>
          <b>{T.n}</b>
          <small title="No tempo do vídeo editado">entra em {moFmt(src2ed(ranges, edDur, m.srcT))} s</small>
        </div>
        <button type="button" className="mebt cheio" onClick={() => useMotion.setState({ sel: null })}>
          <Traco d={IC_CERTO} />
          Concluir
        </button>
      </header>
      <div className="merol">
        <div className="mecampos">
          {T.campos.map(([k, lab, multi]) => (
            <label key={k} className={'mecampo' + (multi ? ' largo' : '')}>
              <span>{lab}</span>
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
                  rows={1}
                  value={m.campos[k] || ''}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  onChange={(e) => campo(k, e.target.value.replace(/\s*\n\s*/g, ' '))}
                />
              )}
            </label>
          ))}
        </div>
        <TextoMotion m={m} />
        <div className="mefim">
          <label className="mecampo">
            <span>Duração (s)</span>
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
          <label className="mecampo">
            <span>Template</span>
            <select value={m.tpl} onChange={(e) => ehTpl(e.target.value) && trocarTemplate(m.id, e.target.value)}>
              <OpcoesTpl />
            </select>
          </label>
          <button type="button" className="mesom" aria-pressed={m.som !== false} aria-label="Efeito sonoro deste motion" title={m.som !== false ? 'Com efeito sonoro. Clique para tirar' : 'Sem efeito sonoro. Clique para pôr'} onClick={() => mudarMotion(m.id, { som: m.som === false ? undefined : false })}>
            <Traco d={m.som !== false ? IC_SOM : IC_MUDO} />
            <span>Som</span>
          </button>
        </div>
        {T.pos && (
          <div className="melin">
            <span>{m.tpl === 'co' ? 'Texto' : 'Lado'}</span>
            <Escolha
              rotulo={m.tpl === 'co' ? 'Texto do lado' : 'Posição'}
              atual={m.campos.pos === 'dir' ? 'dir' : 'esq'}
              escolher={(v) => campo('pos', v)}
              opcoes={[
                { id: 'esq', n: 'À esquerda' },
                { id: 'dir', n: 'À direita' },
              ]}
            />
          </div>
        )}
      </div>
      <footer>
        <button type="button" className="mebt" title="Entra 0,5 s antes" onClick={() => deslocarMotion(m.id, -0.5)}>
          <Traco d="M14.5 6L8.5 12l6 6" />
          0,5 s
        </button>
        <button type="button" className="mebt" title="Entra 0,5 s depois" onClick={() => deslocarMotion(m.id, 0.5)}>
          0,5 s
          <Traco d="M9.5 6l6 6-6 6" />
        </button>
        <button
          type="button"
          className="mebt"
          title="Ver no preview"
          onClick={() => {
            useMotion.setState({ prevTpl: null })
            moIr(Math.max(0, m.srcT - 0.4), true)
          }}
        >
          <Traco d={IC_VER} />
          Ver
        </button>
        <button type="button" className="mebt tira" title="Remover o motion" aria-label="Remover o motion" onClick={() => removerMotion(m.id)}>
          <Traco d={IC_LIXO} />
        </button>
      </footer>
    </div>
  )
}
