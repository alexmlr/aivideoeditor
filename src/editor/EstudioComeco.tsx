// "Por onde você quer começar?": a primeira tela do estúdio (Estudio.tsx). Cada modelo já aparece em cima do vídeo da pessoa, com as cores da marca dela e,
// se ela marcou um trecho no roteiro, com as palavras dele. O que ela deixou pela metade também espera aqui.
import { useEffect, useMemo, useRef, useState } from 'react'
import { quadroDoDesenho, type DesenhoLivre } from '../core/motionLivre'
import { Traco } from './ControleVoz'
import { capaDoDesenho, comecar, jogarRascunhoFora, rascunhoEstudio, useEstudio, type RascunhoEstudio } from './estudioEstado'
import { IC } from './EstudioPecas'
import { IconeLixeira } from './IconeLixeira'
import { resolverKit } from './kits'
import { useMarca } from './marca'
import { useVertical } from './MiniMotion'
import { girarMini, ligarMini } from './miniaturas'
import { carregarKit, moDesenha, moTEstatico, quadroMo } from './motionDesenho'
import { infoPedido, ondeFoiFeito, pedDe } from './motionEstado'
import { fichaLivre, imagensProntas, motionDe } from './motionLivre'
import { emBranco, fazerPartida, imagemPequena, letrasDasPartidas, paletaDaqui, PARTIDAS, type Cenario } from './partidas'
import { useQuadroDaAgulha, type QuemFala } from './quemFala'
import { useEditor } from './store'

/** O que está escrito no trecho que ela marcou no roteiro ('' = ela não veio de lá). */
function fraseMarcada(): string {
  const { de } = useEstudio.getState()
  if (de.k !== 'pedido') return ''
  const it = useEditor.getState().items.find((x) => x.uid === de.uid)
  const p = pedDe(de.uid)
  return (it?.type === 'row' && p && infoPedido(it, p)?.texto) || ''
}

export function Comeco() {
  const pe = useVertical()
  const quem = useQuadroDaAgulha()
  const src = useMarca((s) => s.logo)
  const [frase] = useState(fraseMarcada)
  // as letras dos modelos e a logo chegam antes: ninguém vê um modelo se arrumando
  const [cenario, setCenario] = useState<Cenario | null>(null)
  useEffect(() => {
    let vale = true
    void Promise.all([letrasDasPartidas(), src ? imagemPequena(src).catch(() => null) : null]).then(async ([, logo]) => {
      if (logo) await imagensProntas({ ...emBranco(pe), camadas: [{ id: 'l', tipo: 'imagem', img: logo.img, x: 0, y: 0, w: 1, h: 1, quando: 0, ent: 'mola' }] })
      if (vale) setCenario({ pe, p: paletaDaqui(), logo })
    })
    return () => {
      vale = false
    }
  }, [pe, src])
  const ds = useMemo(() => cenario && PARTIDAS.map((x) => fazerPartida(x, cenario, frase)), [cenario, frase])
  return (
    <div className="estcomeco">
      {frase && (
        <p className="estfrase" title={frase}>
          <mark>{frase}</mark>
          <span>No vídeo, cada texto entra quando você o diz.</span>
        </p>
      )}
      <Rascunho />
      <div className={'estpartidas' + (pe ? ' pe' : '')} role="group" aria-label="Por onde você quer começar?">
        {PARTIDAS.map((x, i) => (
          <button key={x.id} type="button" disabled={!ds} onClick={() => ds && comecar(ds[i])} onMouseEnter={(e) => girarMini(e.currentTarget.querySelector('canvas'), true)} onMouseLeave={(e) => girarMini(e.currentTarget.querySelector('canvas'), false)}>
            <NoVideo d={ds?.[i] ?? null} pe={pe} quem={quem} />
            <b>{x.n}</b>
            <small>{x.dica}</small>
          </button>
        ))}
        <button type="button" onClick={() => comecar(emBranco(pe))}>
          <span className="estbranco">
            <Traco d={IC.mais} />
          </span>
          <b>Em branco</b>
          <small>O quadro vazio, para montar do seu jeito</small>
        </button>
      </div>
    </div>
  )
}

/** Um modelo no quadro do vídeo, no lugar em que ele fica. Chega quando aparece e, com o mouse no cartão, recomeça. */
function NoVideo({ d, pe, quem }: { d: DesenhoLivre | null; pe: boolean; quem: QuemFala | null }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const Q = quadroDoDesenho(pe)
  const [w, h] = pe ? [288, 512] : [512, 288]
  useEffect(() => {
    if (!d || !quem || !cv.current) return
    const m = { ...motionDe(d), xf: ondeFoiFeito(d) }
    return ligarMini(
      cv.current,
      (c, t) => {
        c.scale(w / Q.w, w / Q.w)
        quem.pinta(c, { x: 0, y: 0, s: 1 })
        moDesenha(c, m, t, quadroMo(pe))
      },
      moTEstatico(m, quadroMo(pe)),
      d.dur,
    )
  }, [d, quem, pe, Q.w, w])
  return <canvas ref={cv} width={w} height={h} aria-hidden="true" />
}

/** O que ela deixou pela metade da última vez. */
function Rascunho() {
  const [r, setR] = useState<{ r: RascunhoEstudio; capa: string } | null>(null)
  useEffect(() => {
    const x = rascunhoEstudio()
    if (!x) return
    let vale = true
    void carregarKit(fichaLivre(x.d)).then(() => vale && setR({ r: x, capa: capaDoDesenho(x.d, 260) }))
    return () => {
      vale = false
    }
  }, [])
  if (!r) return null
  const { d, nome, kit } = r.r
  return (
    <div className="estresto">
      <img src={r.capa} alt="" draggable={false} />
      <span>
        <b>Continue de onde você parou</b>
        <small>{nome || 'Um motion que ainda não foi usado'}</small>
      </span>
      <button type="button" className="mebt cheio" onClick={() => comecar(d, { nome, kit, salvo: (kit && resolverKit(kit).livre) || null, mudou: true })}>
        Continuar
      </button>
      <button
        type="button"
        className="mebt tira"
        aria-label="Jogar fora"
        title="Jogar fora"
        onClick={() => {
          jogarRascunhoFora()
          setR(null)
        }}
      >
        <IconeLixeira />
      </button>
    </div>
  )
}
