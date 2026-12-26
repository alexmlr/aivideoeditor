// A janela que escolhe o logo ou o fundo da abertura (aba Abertura): do computador, um quadro do próprio vídeo, uma imagem que já está em
// Minhas mídias ou, no fundo, uma criada com IA. Abre acima do botão, como as outras janelas da etapa.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { ehVinheta, gravados } from '../core/trechos'
import type { LadoVinheta, MidiaVinheta } from '../core/vinheta'
import { fonteDe } from '../core/partes'
import { trechosAgora } from './agora'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { olhar, useIntroIA } from './iaIntro'
import { IconeIA } from './IconeIA'
import { FormCena } from './IntroIA'
import { MiniaturaMidia } from './MiniaturaMidia'
import { capturarQuadro } from './miniatura'
import { usePool } from './pool'
import { previaAtual } from './previa'
import { topoAcima } from './Transicoes'
import { daPool, guardarNasIntros, mostrarVinheta, mudarModelo } from './vinhetas'

const LARG = 420
const useJanelaImagem = create<{ lado: LadoVinheta; k: 'logo' | 'foto'; x: number; y: number } | null>(() => null)
/** Abre a janela acima do ponto (x, y). */
export const abrirJanelaImagem = (lado: LadoVinheta, k: 'logo' | 'foto', x: number, y: number) => useJanelaImagem.setState({ lado, k, x, y }, true)
const fechar = () => useJanelaImagem.setState(null, true)

/** O quadro do vídeo que está na prévia (com a agulha na vinheta, o primeiro da fala). */
async function quadroDoVideo(): Promise<MidiaVinheta> {
  const { fontes, ranges } = trechosAgora()
  const t = previaAtual.p?.currentTime ?? 0
  const T = ehVinheta(t) ? (gravados(ranges)[0]?.s ?? 0) + 0.3 : t
  const f = fontes[fontes.length > 1 ? fonteDe(fontes, T) : 0]
  const b = await capturarQuadro(f.url!, Math.max(0, T - f.off), 1920)
  const im = await createImageBitmap(b)
  const m = { nome: 'Quadro do vídeo', arquivo: b, url: URL.createObjectURL(b), w: im.width, h: im.height }
  im.close()
  return m
}

export function JanelaImagem() {
  const j = useJanelaImagem()
  const ref = useRef<HTMLDivElement>(null)
  const arq = useRef<HTMLInputElement>(null)
  const midias = usePool((s) => s.midias)
  const [lendo, setLendo] = useState('')
  const [erro, setErro] = useState('')
  const [ia, setIA] = useState(false)
  useLayoutEffect(() => {
    if (ref.current && j) ref.current.style.top = topoAcima(j.y, ref.current.offsetHeight, 14) + 'px'
  })
  useEffect(() => {
    if (!j) return
    setErro('')
    // (o fundo ainda sendo criado: a janela volta no andamento)
    const { indo } = useIntroIA.getState()
    setIA(j.k === 'foto' && !!indo?.fundo && indo.lado === j.lado)
    olhar(j.lado)
    // (o menu do motor abre fora dela)
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.intjan,.mmenu') && fechar()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    return () => {
      olhar(null)
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
    }
  }, [j])
  useEffect(() => fechar, [])
  if (!j) return null
  const { lado, k } = j
  const logo = k === 'logo'
  const usar = (m: MidiaVinheta | null) => {
    if (!m) return
    mudarModelo(lado, { [k]: m })
    mostrarVinheta(lado)
    fechar()
  }
  const com = (quem: string, f: () => Promise<MidiaVinheta | null>) => {
    setLendo(quem)
    setErro('')
    f()
      .then(usar, (e: Error) => setErro(e.message || String(e)))
      .finally(() => setLendo(''))
  }
  const imagens = midias.filter((m) => !m.video && m.thumb)
  const titulo = logo ? 'Logo' : 'Foto de fundo'
  return createPortal(
    <div ref={ref} className="trpainel intjan pr-local" role="dialog" aria-label={titulo} style={{ left: Math.min(Math.max(8, j.x - LARG / 2), innerWidth - LARG - 8), top: j.y, width: LARG }}>
      <div className="trtopo">
        {ia && (
          <button type="button" className="mebt" title="Voltar" aria-label="Voltar" onClick={() => setIA(false)}>
            <Traco d="M14.5 6l-6 6 6 6" />
          </button>
        )}
        <b>{ia ? 'Fundo criado com IA' : titulo}</b>
        <BotaoFechar aoClicar={fechar} />
      </div>
      {ia && <FormCena lado={lado} tipo="imagem" fundo pronto={fechar} />}
      {!ia && (
        <>
          <div className={'somde' + (logo ? ' um' : '')}>
            <button type="button" className="pr-local" disabled={!!lendo} onClick={() => arq.current!.click()}>
              <Traco d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
              <b>{lendo === 'arq' ? 'Lendo a imagem…' : 'Do computador'}</b>
              <small>{logo ? 'PNG com fundo transparente fica melhor' : 'Uma foto ou uma arte sua'}</small>
            </button>
            {!logo && (
              <button type="button" className="pr-local" disabled={!!lendo} onClick={() => com('quadro', quadroDoVideo)}>
                <Traco d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
                <b>{lendo === 'quadro' ? 'Pegando o quadro…' : 'Quadro do vídeo'}</b>
                <small>O que está na prévia agora</small>
              </button>
            )}
            {!logo && (
              <button type="button" className="pr-api intcomia" disabled={!!lendo} onClick={() => setIA(true)}>
                <IconeIA />
                <b>Criar com IA</b>
                <small>Uma imagem no clima do vídeo, já escura onde o texto entra</small>
              </button>
            )}
            <input
              ref={arq}
              type="file"
              accept="image/*,.svg"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f)
                  com('arq', async () => {
                    const [m] = await guardarNasIntros([f])
                    if (!m) throw new Error(usePool.getState().erro || 'Não deu para ler esta imagem.')
                    return daPool(m.id)
                  })
              }}
            />
          </div>
          {erro && (
            <p className="vzerro" role="alert">
              {erro}
            </p>
          )}
          {imagens.length > 0 && (
            <>
              <p className="metit">Minhas mídias</p>
              <div className="intfotos">
                {imagens.map((m) => (
                  <button key={m.id} type="button" title={m.nome} aria-label={'Usar ' + m.nome} disabled={!!lendo} onClick={() => usar(daPool(m.id))}>
                    <MiniaturaMidia src={m.thumb!} w={m.w} h={m.h} />
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>,
    document.body,
  )
}
