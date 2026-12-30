// Regenerar com Zivo IA: as mídias geradas pela IA levam um iconezinho de IA. Ele abre uma janela flutuante com o texto da
// cena (para mudar, se quiser) e o botão Regenerar: a mídia nova entra em Geradas com IA e toma o lugar da antiga na
// linha do tempo (mesmo trecho, transições e efeito). A antiga continua em Minhas mídias. Um vídeo criado antes, quando havia motor de
// vídeo, só mostra a cena dele e diz que isso volta em breve.
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { somar } from './estimativaIA'
import { abrirRegenerar, fecharRegenerar, regenerarMidia, useRegenerar } from './geracaoIA'
import { IconeIA } from './IconeIA'
import { MiniaturaMidia } from './MiniaturaMidia'
import { MOTOR_IMAGEM } from './motoresIA'
import { usePool, type MidiaPool } from './pool'
import { VideoEmBreve } from './VideoEmBreve'
import './regenerar.css'

/** O iconezinho de IA na mídia gerada: abre a janela de regenerar. Regenerando, mostra o andamento. */
export function BotaoRegenerarIA({ m }: { m: MidiaPool }) {
  const pct = useRegenerar((s) => s.indo[m.id])
  if (!m.ia) return null
  const indo = pct != null
  return (
    <button
      type="button"
      className={'cantoia' + (indo ? ' indo' : '')}
      aria-label={indo ? 'Regenerando com Zivo IA' : 'Gerada com Zivo IA: mudar o texto e regenerar'}
      title={indo ? 'Regenerando com Zivo IA… ' + Math.round(pct * 100) + '%' : 'Gerada com Zivo IA · clique para mudar o texto e regenerar'}
      onClick={(e) => {
        e.stopPropagation()
        abrirRegenerar(m.id)
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onDragStart={(e) => e.preventDefault()}
      draggable={false}
    >
      <IconeIA />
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
      <b>{Math.round(pct * 100)}%</b>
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
  const video = m.ia.tipo === 'video'

  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    const t = texto.current
    if (t && !t.readOnly) {
      t.focus()
      t.setSelectionRange(t.value.length, t.value.length)
    }
  }, [])

  const fechar = () => {
    ref.current?.close()
    fecharRegenerar()
  }
  const regenerar = () => {
    if (indo || video || !txt.trim()) return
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
            <span>{video ? 'Este vídeo foi criado com Zivo IA. Ele continua no seu projeto e em Minhas mídias.' : 'Mude o texto da cena, se quiser, e gere outra. A nova toma o lugar desta na linha do tempo; esta continua em Minhas mídias.'}</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="regencorpo">
          <div className="regenth">{m.thumb ? <MiniaturaMidia src={m.thumb} w={m.w} h={m.h} /> : <i />}</div>
          <label className="mecampo">
            <span>{video ? 'O que ele mostra' : 'O que a mídia vai mostrar'}</span>
            <textarea ref={texto} rows={5} maxLength={1400} value={txt} disabled={indo} readOnly={video} onChange={(e) => setTxt(e.target.value)} />
            {!video && <small>{'Imagem' + (admin ? ' · ' + MOTOR_IMAGEM.nome : '') + ' · Ctrl + Enter regenera'}</small>}
          </label>
        </div>
        {video ? (
          <VideoEmBreve>Criar outro vídeo volta quando o motor chegar. Por enquanto, a Zivo IA cria imagens.</VideoEmBreve>
        ) : (
          <>
            {erro && <p className="vzerro">{erro}</p>}
            <footer className="trpe">
              <button type="button" className="vzlink" disabled={indo || txt === m.ia.cena_pt} onClick={() => setTxt(m.ia.cena_pt)}>
                Voltar ao texto original
              </button>
              <div className="vzacao">
                <BotaoIA pct={indo ? pct : null} off={!txt.trim()} aoClicar={regenerar}>
                  {indo ? 'Regenerando… ' + Math.round(pct * 100) + '%' : 'Regenerar'}
                </BotaoIA>
                <CustoEstimado est={somar({ nome: '1 × ' + MOTOR_IMAGEM.nome, usd: MOTOR_IMAGEM.usd })} rotulo="Custo estimado" />
              </div>
            </footer>
          </>
        )}
      </div>
    </dialog>,
    document.body,
  )
}
