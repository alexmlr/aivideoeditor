// Regenerar com Zivo IA: as mídias geradas pela IA levam um iconezinho de IA. Ele abre uma janela flutuante com o texto da
// cena (para mudar, se quiser) e o botão Regenerar: a mídia nova entra em Geradas com IA e toma o lugar da antiga na
// linha do tempo (mesmo trecho, transições e efeito). A antiga continua em Minhas mídias.
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { somar } from './estimativaIA'
import { abrirRegenerar, duracaoEfetiva, fecharRegenerar, regenerarMidia, useRegenerar } from './geracaoIA'
import { IconeIA } from './IconeIA'
import { MiniaturaMidia } from './MiniaturaMidia'
import { motorIA, usdMotor } from './motoresIA'
import { usePool, type MidiaPool } from './pool'
import './regenerar.css'

/** O iconezinho de IA na mídia gerada: abre a janela de regenerar. Regenerando, mostra o andamento. */
export function BotaoRegenerarIA({ m, className = '' }: { m: MidiaPool; className?: string }) {
  const pct = useRegenerar((s) => s.indo[m.id])
  if (!m.ia) return null
  const indo = pct != null
  return (
    <button
      type="button"
      className={'regenbt' + (indo ? ' indo' : '') + (className ? ' ' + className : '')}
      aria-label={indo ? 'Regenerando com IA' : 'Gerada com IA: mudar o texto e regenerar'}
      title={indo ? 'Regenerando com IA… ' + Math.round(pct * 100) + '%' : 'Gerada com IA · clique para mudar o texto e regenerar'}
      onClick={(e) => {
        e.stopPropagation()
        abrirRegenerar(m.id)
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onDragStart={(e) => e.preventDefault()}
      draggable={false}
    >
      <IconeIA />
      {indo && <span>{Math.round(pct * 100)}%</span>}
    </button>
  )
}

/** Regenerando: a miniatura enche de roxo por cima, com o andamento. */
export function RegenerandoNaMidia({ id }: { id: string }) {
  const pct = useRegenerar((s) => s.indo[id])
  if (pct == null) return null
  return (
    <span className="regenfaixa pr-api" aria-hidden="true">
      <i style={{ width: pct * 100 + '%' }} />
    </span>
  )
}

/** A janela (uma só, para a etapa toda): aberta pelo iconezinho de IA ou pelo menu da mídia na linha do tempo. */
export function JanelaRegenerar() {
  const id = useRegenerar((s) => s.aberta)
  const m = usePool((s) => (id ? s.midias.find((x) => x.id === id) : undefined))
  if (!id || !m?.ia) return null
  return <Janela key={id} m={m as MidiaPool & { ia: NonNullable<MidiaPool['ia']> }} />
}

function Janela({ m }: { m: MidiaPool & { ia: NonNullable<MidiaPool['ia']> } }) {
  const ref = useRef<HTMLDialogElement>(null)
  const texto = useRef<HTMLTextAreaElement>(null)
  const [txt, setTxt] = useState(m.ia.cena_pt)
  const pct = useRegenerar((s) => s.indo[m.id])
  const erro = useRegenerar((s) => (s.erro?.id === m.id ? s.erro.txt : null))
  const indo = pct != null
  const admin = useEhAdmin()
  const motor = motorIA(m.ia.motor)
  const custo = motor ? somar({ nome: '1 × ' + motor.nome + (m.ia.tipo === 'video' ? ' (' + duracaoEfetiva(m.ia) + ' s)' : ''), usd: usdMotor(motor, m.ia.duracao) }) : null

  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    const t = texto.current
    if (t) {
      t.focus()
      t.setSelectionRange(t.value.length, t.value.length)
    }
  }, [])

  const fechar = () => {
    ref.current?.close()
    fecharRegenerar()
  }
  const regenerar = () => {
    if (indo || !txt.trim()) return
    // a janela fecha sozinha quando a nova entra; se der erro, ele aparece aqui
    void regenerarMidia(m.id, txt).then(() => {
      if (!useRegenerar.getState().erro) fecharRegenerar()
    })
  }

  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Regenerar com Zivo IA"
      onCancel={aoCancelar(fechar)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) regenerar()
      }}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan regenjan pr-api">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>Regenerar com Zivo IA</b>
            <span>Mude o texto da cena, se quiser, e gere outra. A nova toma o lugar desta na linha do tempo; esta continua em Minhas mídias.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="regencorpo">
          <div className="regenth">{m.thumb ? <MiniaturaMidia src={m.thumb} w={m.w} h={m.h} /> : <i />}</div>
          <label className="mecampo">
            <span>O que a mídia vai mostrar</span>
            <textarea ref={texto} rows={5} maxLength={1400} value={txt} disabled={indo} onChange={(e) => setTxt(e.target.value)} />
            <small>{(m.ia.tipo === 'video' ? 'Vídeo de ' + duracaoEfetiva(m.ia) + ' s' : 'Imagem') + (admin ? ' · ' + (motor?.nome ?? m.ia.motor) : '') + ' · Ctrl + Enter regenera'}</small>
          </label>
        </div>
        {erro && <p className="vzerro">{erro}</p>}
        <footer className="trpe">
          <button type="button" className="vzlink" disabled={indo || txt === m.ia.cena_pt} onClick={() => setTxt(m.ia.cena_pt)}>
            Voltar ao texto original
          </button>
          <div className="vzacao">
            <BotaoIA pct={indo ? pct : null} off={!txt.trim()} aoClicar={regenerar}>
              {indo ? 'Regenerando… ' + Math.round(pct * 100) + '%' : 'Regenerar'}
            </BotaoIA>
            <CustoEstimado est={custo} rotulo="Custo estimado" />
          </div>
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}
