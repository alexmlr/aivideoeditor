// O menu de um bloco do vídeo base na linha do tempo (botão direito, ou os três pontinhos na faixa aberta): a velocidade, os efeitos e o que se faz
// com ele. No espaço em branco, o tamanho dele. Abre acima do ponteiro.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { VAO_MIN, VEL, velDaFala } from '../core/montagem'
import { nomeDosEfeitos } from '../core/efeitosVideo'
import { Traco } from './ControleVoz'
import { fmtSeg, fmtVel, textoDoBloco } from './FaixaVideo'
import { IconeLixeira } from './IconeLixeira'
import { controlarBloco } from './controle'
import {
  alternarSomDoBloco, comOSeguinte, cortarBloco, desfazerMontagem, divisaNaAgulha, dividirBloco, foraDoLugar, juntarBloco, montagemAgora, mudarEspaco, selecionarBloco, semSom,
  temAlgoMontado, todosOsBlocos, trocarBloco, velocidadeDosBlocos, voltarBloco, type AlvoVideo,
} from './montagemVideo'
import { useEditor } from './store'
import { topoAcima } from './Transicoes'
import './menuVideo.css'

const LARG = 286
export const useMenuVideo = create<{ alvo: AlvoVideo; x: number; y: number } | null>(() => null)
export const abrirMenuVideo = (alvo: AlvoVideo, x: number, y: number) => useMenuVideo.setState({ alvo, x, y }, true)
const fechar = () => useMenuVideo.setState(null, true)

/** As dos botões. As outras, até 4×, são no slider. */
export const VELOCIDADES = [0.5, 1, 1.25, 1.5, 2]
export const ESPACOS = [0.5, 1, 2, 3, 5]
/** O slider da velocidade: 1× no meio, o mesmo passo para dobrar e para cair à metade. */
const L2 = Math.log2(VEL.max)
export const posDe = (v: number) => (Math.log2(v) / L2 + 1) / 2
export const velEm = (p: number) => {
  const v = 2 ** ((p * 2 - 1) * L2)
  // gruda nos valores redondos
  const redondo = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].find((r) => Math.abs(posDe(r) - p) < 0.018)
  return redondo ?? Math.round(v * 20) / 20
}

export interface AcaoBloco {
  nome: string
  d: string
  f: () => void
  dica: string
  off?: boolean
  on?: boolean
}
/** O que se faz com um bloco: as mesmas ações no menu dele e no Controle de Efeitos. */
export function acoesDoBloco(uid: number): AcaoBloco[] {
  const { blocos } = montagemAgora()
  const k = blocos.findIndex((b) => b.uid === uid)
  const b = blocos[k]
  if (!b) return []
  const divisa = divisaNaAgulha(uid)
  const junta = !!comOSeguinte(uid)
  const mudo = semSom(b.it)
  return [
    { nome: 'Dividir', d: 'M12 3.5v17M8.5 8H5a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 5 16h3.5M15.5 8H19a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 16h-3.5', f: () => dividirBloco(uid), dica: divisa ? 'Divide o bloco em dois na agulha, entre duas palavras' : 'Ponha a agulha dentro do bloco, entre duas palavras', off: !divisa },
    { nome: 'Juntar', d: 'M3.5 8.5h6v7h-6zM14.5 8.5h6v7h-6zM9.5 12h5', f: () => juntarBloco(uid), dica: junta ? 'Junta com o bloco de depois' : 'Só dá para juntar com o de depois quando os dois são seguidos na gravação e não têm espaço entre eles', off: !junta },
    { nome: mudo ? 'Com som' : 'Sem som', d: mudo ? 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11' : 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5', f: () => alternarSomDoBloco(uid), dica: mudo ? 'Devolve o som do bloco' : 'Tira o som do bloco: a imagem continua', on: mudo },
    { nome: 'Antes', d: 'M19 12H6M11 7l-5 5 5 5', f: () => trocarBloco(uid, -1), dica: 'Troca de lugar com o bloco de antes (Alt+←)', off: !k },
    { nome: 'Depois', d: 'M5 12h13M13 7l5 5-5 5', f: () => trocarBloco(uid, 1), dica: 'Troca de lugar com o bloco de depois (Alt+→)', off: k === blocos.length - 1 },
    { nome: 'Espaço', d: 'M4 6v12M20 6v12M12 9v6M9 12h6', f: () => (mudarEspaco(uid, b.vao + 1), selecionarBloco({ uid, vao: true })), dica: 'Abre 1 s em branco antes do bloco: bom para uma imagem ou um motion' },
  ]
}

export function MenuVideo() {
  const m = useMenuVideo()
  useEditor((s) => s.items)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current && m) ref.current.style.top = topoAcima(m.y, ref.current.offsetHeight) + 'px'
  })
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.mmenu') && fechar()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      fechar()
    }
    // (a faixa que se abre junto com o menu também avisa por resize: só fecha se a janela mudou mesmo)
    const [w, h] = [innerWidth, innerHeight]
    const mudou = () => (innerWidth !== w || innerHeight !== h) && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    addEventListener('resize', mudou)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
      removeEventListener('resize', mudou)
    }
  }, [m])
  useEffect(() => fechar, [])
  if (!m) return null
  const { uid, vao } = m.alvo
  const { blocos } = montagemAgora()
  const k = blocos.findIndex((b) => b.uid === uid)
  const b = blocos[k]
  if (!b || (vao && !b.vao)) return null
  const vel = velDaFala(b.it)
  const todos = todosOsBlocos()
  const iguais = blocos.every((x) => velDaFala(x.it) === vel)
  const fx = nomeDosEfeitos(b.it.fx)
  /** Fecha o menu e faz. */
  const faz = (f: () => void) => () => {
    fechar()
    f()
  }
  const x = Math.max(8, Math.min(m.x, innerWidth - LARG - 8))
  return createPortal(
    <div ref={ref} className="mmenu mvmenu pr-local" role="menu" style={{ left: x, top: m.y, width: LARG }} onContextMenu={(e) => e.preventDefault()}>
      {vao ? (
        <>
          <div className="mmmotit">
            <b>Espaço em branco</b>
            <small>tela preta, sem som</small>
          </div>
          <div className="mmop">
            <span className="mmic">
              <Traco d="M4 6v12M20 6v12M8 12h8M10 9.5L7.5 12l2.5 2.5M14 9.5l2.5 2.5-2.5 2.5" />
            </span>
            <span>Tamanho</span>
            <span className="mmopval">{fmtSeg(b.vao)}</span>
            <input type="range" min={VAO_MIN} max={Math.max(10, Math.ceil(b.vao))} step={0.1} value={b.vao} style={{ '--v': (b.vao - VAO_MIN) / (Math.max(10, Math.ceil(b.vao)) - VAO_MIN) } as React.CSSProperties} aria-label="Tamanho do espaço em branco" onChange={(e) => mudarEspaco(uid, +e.target.value)} />
          </div>
          <div className="mvfichas">
            {ESPACOS.map((s) => (
              <button key={s} type="button" aria-pressed={Math.abs(b.vao - s) < 0.05} onClick={() => mudarEspaco(uid, s)}>
                {String(s).replace('.', ',')} s
              </button>
            ))}
          </div>
          <p className="mvnota">Com a agulha aqui, o Inserir das suas mídias põe a imagem ou o vídeo neste espaço.</p>
          <div className="mmsep" />
          <button type="button" role="menuitem" className="mmdel" onClick={faz(() => mudarEspaco(uid, 0))}>
            <span className="mmic">
              <Traco d="M7 7l10 10M17 7L7 17" />
            </span>
            Fechar o espaço
            <kbd className="mmkbd">Delete</kbd>
          </button>
        </>
      ) : (
        <>
          <div className="mmmotit">
            <b className="mvtit">“{textoDoBloco(b)}”</b>
            <small>{fmtSeg(b.b - b.a)}</small>
          </div>
          <div className="mmop">
            <span className="mmic">
              <Traco d="M4.5 16.5a8.5 8.5 0 1 1 15 0M12 13.5l4-4.5M12 14.5h.01" />
            </span>
            <span>Velocidade</span>
            <span className="mmopval">{fmtVel(vel)}</span>
            <input
              type="range"
              min={0}
              max={1000}
              step={1}
              value={Math.round(posDe(vel) * 1000)}
              style={{ '--v': posDe(vel) } as React.CSSProperties}
              aria-label="Velocidade do bloco"
              aria-valuetext={fmtVel(vel)}
              title="A voz continua no mesmo tom"
              onChange={(e) => velocidadeDosBlocos([uid], velEm(+e.target.value / 1000))}
            />
          </div>
          <div className="mvfichas">
            {VELOCIDADES.map((v) => (
              <button key={v} type="button" aria-pressed={vel === v} title={v === 1 ? 'A velocidade da gravação' : v < 1 ? 'Câmera lenta' : 'Mais rápido'} onClick={() => velocidadeDosBlocos([uid], v)}>
                {fmtVel(v)}
              </button>
            ))}
          </div>
          {todos.length > 1 && !iguais && (
            <button type="button" className="mvtodos" onClick={() => velocidadeDosBlocos(todos, vel)}>
              Usar {fmtVel(vel)} no vídeo todo
            </button>
          )}
          <div className="mmsep" />
          <button type="button" role="menuitem" className="mvfx" title="No Controle de Efeitos" onClick={faz(() => controlarBloco({ uid }, 'efeitos'))}>
            <span className="mmic">
              <Traco d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9zM19 16.5v4M17 18.5h4" />
            </span>
            Efeitos
            {fx && <span className="mmefon">{fx}</span>}
            <Traco d="M10 7l5 5-5 5" />
          </button>
          <div className="mmsep" />
          <div className="mvacoes">
            {acoesDoBloco(uid).map((a) => (
              <button key={a.nome} type="button" role="menuitem" className={a.on ? 'on' : undefined} disabled={a.off} title={a.dica} onClick={faz(a.f)}>
                <span className="mmic">
                  <Traco d={a.d} />
                </span>
                {a.nome}
              </button>
            ))}
          </div>
          <div className="mmsep" />
          {foraDoLugar(uid) && (
            <button type="button" role="menuitem" title="O bloco volta para onde estava na gravação" onClick={faz(() => voltarBloco(uid))}>
              <span className="mmic">
                <Traco d="M9 14.5L4.5 10 9 5.5M4.5 10H14a5 5 0 0 1 0 10h-3" />
              </span>
              Voltar ao lugar original
            </button>
          )}
          {temAlgoMontado() && (
            <button type="button" role="menuitem" title="Tira a ordem nova, os espaços, as velocidades e os efeitos do vídeo todo" onClick={faz(desfazerMontagem)}>
              <span className="mmic">
                <Traco d="M4 5v5h5M4.5 10a8 8 0 1 1-.5 4" />
              </span>
              Deixar o vídeo como veio da Decupagem
            </button>
          )}
          <button type="button" role="menuitem" className="mmdel" disabled={blocos.length < 2} title="A fala sai do vídeo. Dá para devolver na Decupagem" onClick={faz(() => cortarBloco(uid))}>
            <span className="mmic">
              <IconeLixeira />
            </span>
            Cortar do vídeo
            <kbd className="mmkbd">Delete</kbd>
          </button>
        </>
      )}
    </div>,
    document.body,
  )
}
