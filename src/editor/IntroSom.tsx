// Aba Aberturas › Som: o som da abertura (ou do encerramento), os da pessoa guardados, o volume e o encontro com a trilha sonora do vídeo.
// Escolher um som já o toca com a imagem; puxar a troca, no desenho ou na linha do tempo, muda quanto ela dura.
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { naVolta, trocaDe, VOL_SOM, type Mistura } from '../core/audio/sons'
import type { Intervalo } from '../core/tipos'
import { trechoVinheta, type LadoVinheta, type Vinheta } from '../core/vinheta'
import { useTrechos } from './agora'
import { AlcaTroca, CurvasTroca, emS1 } from './AlcaTroca'
import { arrastavel } from './arrasteAbertura'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { IconeTocar } from './IconeTocar'
import { usarMeuSom, usarSom, useSomIntro } from './somIntro'
import { segundos } from './IntroCampos'
import { abrirJanelaSom } from './JanelaSom'
import { abrirSomIA, JanelaSomIntro } from './JanelaSomIntro'
import { useMeusSons } from './meusSons'
import { abrirMenuSom, MenuSom } from './MenuSom'
import { Escolha, Regua } from './PecasMeio'
import { previaAtual } from './previa'
import { TIPOS_MUSICA, usarMinhaMusica, useSonsIA } from './sonsIA'
import { SR_SONS, useMistura } from './sonsVideo'
import { BIBLIOTECA } from './vinhetaSintese'
import { fichaPronta, somDaVinheta, useSomVinheta } from './vinhetaSom'
import { escolherSom, limitesDur, mostrarVinheta, mudarSomDela, mudarTroca, mudarVinheta, ouvirTroca, porOuVer, TROCA_MAX } from './vinhetas'
import './introSom.css'

const IC_VOL = 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11'
const IC_MUDO = 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.8l4.5 4.5M20.5 9.8L16 14.3'
const IC_ARQ = 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15'
const IC_CRUZA = 'M3.5 7c6.5 0 9.5 10 17 10M3.5 17c6.5 0 9.5-10 17-10'
const IC_JUNTO = 'M3.5 8.5c2.8-3 5.7-3 8.5 0s5.7 3 8.5 0M3.5 16c2.8-3 5.7-3 8.5 0s5.7 3 8.5 0'

/** O desenho de um som num cartão: barras dos dois lados da linha do meio. */
const BARRAS = 14
const paraBarras = (hs: number[]) => Array.from({ length: BARRAS }, (_, k) => Math.max(...hs.slice(Math.floor((k * hs.length) / BARRAS), Math.max(Math.floor((k * hs.length) / BARRAS) + 1, Math.floor(((k + 1) * hs.length) / BARRAS)))))
const Onda = ({ hs }: { hs: number[] }) => (
  <svg viewBox={'0 0 ' + BARRAS * 4 + ' 34'} preserveAspectRatio="none" aria-hidden="true">
    <path
      d={paraBarras(hs)
        .map((h, k) => 'M' + (k * 4 + 2) + ' ' + (17 - Math.max(0.6, h * 15)).toFixed(1) + 'V' + (17 + Math.max(0.6, h * 15)).toFixed(1))
        .join('')}
    />
  </svg>
)
const daTexto = (t: string) => [...t].map((c) => +c / 9)
/** O desenho do som do modelo enquanto ele não ficou pronto. */
const ONDA_MODELO = daTexto('1346975846937584637242321111')

export function IntroSom({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const abre = lado === 'abre'
  const { midia, som } = v
  const meus = useMeusSons((s) => s.lista)
  useSomVinheta()
  const m = useMistura()
  const { ranges, edDur } = useTrechos()
  const { lendo, criando, erroArq } = useSomIntro()
  const arq = useRef<HTMLInputElement>(null)
  const ficha = somDaVinheta(v)
  const mudo = ficha === 'mudo'
  // (numa imagem, o som que vem com ela é o Suave)
  const id = som?.id === 'auto' && midia ? 'lib:suave' : (som?.id ?? '')
  const r = trechoVinheta(ranges, lado)
  const cartao = (x: { id: string; n: string; dica: string; hs?: number[]; ia?: boolean }) => (
    <button
      key={x.id || 'nada'}
      type="button"
      role="radio"
      aria-checked={id === x.id}
      title={x.dica}
      className={(x.ia ? 'pr-api' : '') + (id === x.id && ficha === 'faz' ? ' faz' : '')}
      {...arrastavel({
        o: 'som',
        // (o som do próprio vídeo é só deste lado)
        lado: x.id === 'video' ? lado : undefined,
        soltar: (l) => {
          escolherSom(l, x.id ? { id: x.id, nome: x.n } : null)
          porOuVer(l)
        },
      })}
      onClick={() => {
        useSomIntro.setState({ erroArq: '' })
        usarSom(lado, x.id ? { id: x.id, nome: x.n } : null)
      }}
    >
      {x.hs ? <Onda hs={x.hs} /> : <Traco d={IC_MUDO} />}
      <b>{x.n}</b>
    </button>
  )
  const menu = (e: MouseEvent, id: string) => {
    e.preventDefault()
    abrirMenuSom(id, e.clientX, e.clientY)
  }
  const real = (de: string) => {
    const f = fichaPronta({ ...v, som: { id: de, nome: '', vol: 0 } })
    return f?.barras
  }
  const meu = meus.find((s) => s.id === id)
  // a lista aberta é a do som escolhido, até a pessoa abrir a outra
  const [aberta, setAberta] = useState({ id, meus: false })
  const nosMeus = meus.length > 0 && (aberta.id === id ? aberta.meus : !!meu)
  const dela = abre ? 'da abertura' : 'do encerramento'
  return (
    <div className="merol introl">
      <div className="intde">
        {meus.length > 0 && (
          <div className="mecats intfontes" role="radiogroup" aria-label="Quais sons mostrar">
            {[false, true].map((m) => (
              <button key={+m} type="button" role="radio" aria-checked={nosMeus === m} onClick={() => setAberta({ id, meus: m })}>
                {m ? 'Meus sons' : 'Prontos'}
                {m && <small>{meus.length}</small>}
              </button>
            ))}
          </div>
        )}
        <div className="somde mais">
          <button type="button" className="pr-local" disabled={lendo} title="Um arquivo do seu computador (não sai dele)" onClick={() => arq.current!.click()}>
            <Traco d={IC_ARQ} />
            <b>{lendo ? 'Lendo o som…' : 'Usar meu som'}</b>
          </button>
          <button type="button" className="pr-api" disabled={lendo || criando} onClick={(e) => abrirSomIA(lado, e.currentTarget)}>
            <IconeIA />
            <b>{criando ? 'Criando o som…' : 'Criar com Zivo IA'}</b>
          </button>
          <input
            ref={arq}
            type="file"
            accept={TIPOS_MUSICA}
            hidden
            onChange={(e) => {
              const a = e.target.files?.[0]
              e.target.value = ''
              if (a) void usarMeuSom(lado, a)
            }}
          />
        </div>
      </div>
      {erroArq && (
        <p className="vzerro" role="alert">
          {erroArq}
        </p>
      )}
      {nosMeus ? (
        <div className="intsons" role="radiogroup" aria-label="Meus sons">
          {meus.toReversed().map((s) => (
            <span key={s.id} className="intmeu" onContextMenu={(e) => menu(e, s.id)}>
              {cartao({ id: s.id, n: s.nome, dica: s.pedido ? s.nome + ' (criado com IA)' : s.nome, hs: s.barras, ia: !!s.pedido })}
              <button type="button" className="intdots" title="Renomear ou apagar" aria-label={'Opções de ' + s.nome} onClick={(e) => menu(e, s.id)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" />
                </svg>
              </button>
            </span>
          ))}
        </div>
      ) : (
        <div className="intsons" role="radiogroup" aria-label={'Som ' + dela}>
          {midia?.video && cartao({ id: 'video', n: mudo && id === 'video' ? 'Sem áudio' : 'Do vídeo', dica: mudo && id === 'video' ? 'Este vídeo não tem áudio: escolha um som ao lado' : 'O som do próprio vídeo', hs: mudo && id === 'video' ? undefined : (real('video') ?? ONDA_MODELO) })}
          {!midia && cartao({ id: 'auto', n: 'Do modelo', dica: 'Feito para o modelo escolhido: cada som cai junto com a imagem', hs: real('auto') ?? ONDA_MODELO })}
          {BIBLIOTECA.map((s) => cartao({ id: 'lib:' + s.id, n: s.n, dica: s.dica, hs: daTexto(s.onda) }))}
          {cartao({ id: '', n: 'Sem som', dica: abre ? 'A abertura fica muda; a trilha sonora toca desde o começo' : 'O encerramento fica mudo; a trilha sonora vai até o fim' })}
        </div>
      )}
      {/* (o que a IA criou repete sem emenda: serve em qualquer tamanho) */}
      {meu && !meu.pedido && <MesmoTamanho lado={lado} v={v} dura={meu.dur} />}
      <Regua
        d={som ? IC_VOL : IC_MUDO}
        nome="Volume"
        txt={(!som ? 0 : som.vol) > 0 ? '+' + som!.vol + ' dB' : som?.vol ? '−' + -som.vol + ' dB' : som ? '0 dB' : 'Sem som'}
        v={som?.vol ?? VOL_SOM.vinheta.min}
        min={VOL_SOM.vinheta.min}
        max={VOL_SOM.vinheta.max}
        step={1}
        disabled={!som || mudo}
        title="Em relação ao volume da voz"
        mudar={(vol) => mudarSomDela(lado, vol)}
      />
      {m?.trilha && r ? <Encontro v={v} m={m} r={r} edDur={edDur} /> : <SemTrilha abre={abre} />}
      <JanelaSomIntro />
      <MenuSom />
    </div>
  )
}

/** Um som da pessoa com outro tamanho: um clique deixa a vinheta do tamanho dele. */
function MesmoTamanho({ lado, v, dura }: { lado: LadoVinheta; v: Vinheta; dura: number }) {
  const [min, max] = limitesDur(v)
  const s = Math.round(Math.max(min, Math.min(max, dura)) * 10) / 10
  if (v.midia?.video || Math.abs(s - v.dur) < 0.25 || Math.abs(s - dura) > 0.6) return null
  return (
    <button
      type="button"
      className="intigual"
      onClick={() => {
        mudarVinheta(lado, { dur: s })
        mostrarVinheta(lado)
      }}
    >
      Este som tem {segundos(s)}.<b>{lado === 'abre' ? 'Deixar a abertura' : 'Deixar o encerramento'} do tamanho dele</b>
    </button>
  )
}

// ---------- o encontro com a trilha ----------
const TROCAS: [number, string, string][] = [
  [0, 'Seca', 'A trilha entra de uma vez'],
  [0.5, 'Rápida', 'Meio segundo de troca'],
  [1.2, 'Suave', 'Um som some enquanto o outro cresce'],
  [2.5, 'Longa', 'Os dois se misturam por mais tempo'],
]
/** Barras do desenho e quanto da vinheta e da fala aparece em volta da troca (s). */
const N = 76
const DENTRO = 0.4
const FALA = 1.9

/** A troca vista de perto: em cima, o som da vinheta; embaixo, a trilha. */
function Encontro({ v, m, r, edDur }: { v: Vinheta; m: Mistura; r: Intervalo; edDur: number }) {
  const { lado, trilha } = v
  const abre = lado === 'abre'
  const cruza = trilha.modo === 'cruza'
  const [puxando, setPuxando] = useState(false)
  const [tocando, setTocando] = useState(false)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])
  const ouvir = () => setTocando(ouvirTroca(lado, () => vivo.current && setTocando(false)))
  const fim = r.acc + (r.e - r.s)
  const [a, b] = trocaDe(r, trilha.s)
  const [t0, t1] = abre ? [Math.max(r.acc, b - TROCA_MAX - DENTRO), Math.min(edDur, b + FALA)] : [Math.max(0, a - FALA), Math.min(fim, a + TROCA_MAX + DENTRO)]
  const pc = (t: number) => ((t - t0) / (t1 - t0)) * 100 + '%'
  // onde a imagem da fala começa a aparecer (ou acaba)
  const fala = abre ? fim - (r.pos ?? 0) : r.acc + (r.pre ?? 0)
  const ondas = useMemo(() => {
    const e = m.efeitos.find((x) => x.vinheta === lado)
    const t = m.trilha!
    const passo = (t1 - t0) / N
    const n = Math.round(passo * SR_SONS)
    /** A força do som em cada barra (uma amostra a cada 4 basta para o desenho). */
    const forca = (l: Float32Array, r: Float32Array, amostra: (i: number) => number) =>
      Array.from({ length: N }, (_, k) => {
        const i0 = Math.round((t0 + k * passo) * SR_SONS)
        let s = 0
        for (let i = 0; i < n; i += 4) {
          const q = amostra(i0 + i)
          if (q >= 0 && q < l.length) s += l[q] * l[q] + r[q] * r[q]
        }
        return Math.sqrt((s * 4) / n)
      })
    const meio = (k: number) => t0 + (k + 0.5) * passo
    const z = e ? Math.round((e.t - (e.de ?? 0)) * SR_SONS) : 0
    const dela = e ? forca(e.l, e.r, (i) => i - z).map((x) => x * e.g) : null
    const nota1 = Math.round(t.desde * SR_SONS)
    const musica = forca(t.l, t.r, (i) => naVolta(t.volta, i - nota1)).map((x, k) => x * t.ganho(meio(k)))
    // (a altura sai do som inteiro, e não da troca: puxando, só as pontas mudam)
    const max = Math.max(1e-4, dela ? Math.max(...dela) : Math.max(...musica) * 2.5)
    const alto = (x: number) => 45 * Math.pow(Math.min(1, x / max), 0.45)
    const barras = (hs: number[], sinal: number) => hs.map((h, k) => (h > 0.4 ? 'M' + (k + 0.5) + ' ' + (50 + sinal * 2.5) + 'V' + (50 + sinal * (2.5 + h)).toFixed(1) : '')).join('')
    return { dela: dela && barras(dela.map((x, k) => alto(x * e!.curva!(meio(k)))), -1), musica: barras(musica.map(alto), 1) }
  }, [m, lado, t0, t1])
  return (
    <>
      <Escolha
        rotulo="Como a trilha encontra este som"
        atual={trilha.modo}
        escolher={(modo) => {
          mudarTroca(lado, { modo })
          ouvir()
        }}
        opcoes={[
          { id: 'cruza', n: v.som ? 'Trocar pela trilha' : abre ? 'Trilha entra com a fala' : 'Trilha acaba com a fala', d: IC_CRUZA, dica: abre ? 'Este som some enquanto a trilha sonora cresce' : 'A trilha sonora some enquanto este som cresce' },
          { id: 'junto', n: v.som ? 'Trilha por baixo' : abre ? 'Trilha desde o começo' : 'Trilha até o fim', d: IC_JUNTO, dica: abre ? 'A trilha sonora toca desde o começo do vídeo, junto com este som' : 'A trilha sonora vai até o fim do vídeo, junto com este som' },
        ]}
      />
      <div className={'intdur inttroca' + (cruza ? '' : ' junto')}>
        <span className={'intcruza ' + lado + (puxando ? ' puxando' : '')}>
          <i className="fala" style={abre ? { left: pc(fala), right: 0 } : { left: 0, width: pc(fala) }}>
            Fala
          </i>
          <svg viewBox={'0 0 ' + N + ' 100'} preserveAspectRatio="none" aria-hidden="true">
            {ondas.dela && <path className="dela" d={ondas.dela} />}
            <path className="mus" d={ondas.musica} />
          </svg>
          {cruza && (
            <span className="encontro" style={{ left: pc(a), width: ((b - a) / (t1 - t0)) * 100 + '%' }}>
              <CurvasTroca />
              <AlcaTroca v={v} r={r} faixa=".intcruza" de={t0} ate={t1} aoPuxar={setPuxando} />
              <b>{emS1(trilha.s)}</b>
            </span>
          )}
          {v.som && <small className="n1">{abre ? 'Som da abertura' : 'Som do encerramento'}</small>}
          <small className="n2">Trilha</small>
        </span>
        <div role="group" aria-label="Quanto dura a troca">
          <button type="button" className="intouvir" title={tocando ? 'Pausar' : cruza ? 'Ouvir a troca' : 'Ouvir este som com a trilha'} aria-label={tocando ? 'Pausar' : 'Ouvir'} onClick={() => (tocando ? previaAtual.p?.pause() : ouvir())}>
            <IconeTocar tocando={tocando} />
          </button>
          {TROCAS.map(([s, n, dica]) => (
            <button
              key={s}
              type="button"
              title={dica}
              disabled={!cruza}
              aria-pressed={cruza && Math.abs(trilha.s - s) < 0.05}
              onClick={() => {
                mudarTroca(lado, { s })
                ouvir()
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

/** Sem trilha sonora no vídeo não há o que trocar: aqui se põe uma. */
function SemTrilha({ abre }: { abre: boolean }) {
  const { lendo, erro } = useSonsIA()
  const arq = useRef<HTMLInputElement>(null)
  const criar = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    abrirJanelaSom('trilha', r.left + r.width / 2, r.top)
    useSonsIA.setState({ outro: true })
  }
  return (
    <section className="intsemtr">
      <b>{abre ? 'E depois da abertura?' : 'E antes do encerramento?'}</b>
      <small>{abre ? 'Com uma trilha sonora no vídeo, este som passa para ela sem corte.' : 'Com uma trilha sonora no vídeo, ela passa para este som sem corte.'}</small>
      <div className="somde mais">
        <button type="button" className="pr-local" disabled={lendo} onClick={() => arq.current!.click()}>
          <Traco d="M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
          <b>{lendo ? 'Lendo a música…' : 'Usar minha música'}</b>
        </button>
        <button type="button" className="pr-api" disabled={lendo} onClick={criar}>
          <IconeIA />
          <b>Criar trilha</b>
        </button>
        <input
          ref={arq}
          type="file"
          accept={TIPOS_MUSICA}
          hidden
          onChange={(e) => {
            const a = e.target.files?.[0]
            e.target.value = ''
            if (a) void usarMinhaMusica(a)
          }}
        />
      </div>
      {erro && (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      )}
    </section>
  )
}
