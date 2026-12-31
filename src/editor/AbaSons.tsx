// Aba "Trilha e Efeitos Sonoros" da coluna do meio: a música de fundo e os efeitos do vídeo. Cada som vem do computador da pessoa (azul) ou
// da Zivo IA (roxo). Da trilha se ajusta tudo: em que ponto da música ela começa, onde ela entra e acaba no vídeo, o volume, a entrada, a
// saída e a subida nas pausas. Os mesmos sons estão na linha do tempo (FaixaSons.tsx), e o que muda num lugar muda no outro.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { forcaEntre, ondaDo } from '../core/audio/onda'
import { ENTRA, naVolta, ondeEntra, PONTA_MAX, pulaDe, SAI, VOL_SOM, type Mistura, type SomExtra } from '../core/audio/sons'
import { wavEstereo } from '../core/audio/wav'
import { ed2src } from '../core/trechos'
import { abrirIntro } from './abrirIntro'
import { abrirSons } from './abrirSons'
import { useTrechos } from './agora'
import { levarPonta, ocuparVideo, pegarTrilha, teclaTrilha, useArrasteTrilha, type ParteTrilha } from './arrasteTrilha'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { ALT_CLIMA, DESENHO_CLIMA, IC_EFEITO, LARG_CLIMA } from './desenhosSom'
import { barra } from './desenhosVoz'
import { baixarArquivo } from './downloads'
import { estimarSom, somar } from './estimativaIA'
import { IconeIA } from './IconeIA'
import { IconeLixeira } from './IconeLixeira'
import { IconeTocar } from './IconeTocar'
import { alternarSom, useMotion } from './motionEstado'
import { OndaBarras } from './OndaBarras'
import { espacoToca } from './painelVoz'
import { Chave, Escolha, Passo, Regua } from './PecasMeio'
import { previaAtual } from './previa'
import {
  agulhaNoVideo, CLIMAS, criarEfeito, criarTrilha, EFEITOS, MAX_TEXTO, moverEfeito, mudarSom, ouvirSom, pedidoDeEfeito, porEfeito, segundosDaTrilha, TIPOS_MUSICA, tirarSom,
  trilhaDe, usarMeuEfeito, usarMinhaMusica, usarTrilha, useSonsIA, type Clima, type Efeito,
} from './sonsIA'
import { SR_SONS, useCriados, useMistura, type Criado } from './sonsVideo'
import { useEditor } from './store'
import './painelVoz.css'
import './introVinhetas.css'
import './abaSons.css'

const IC_NOTA = 'M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'
const IC_ONDA = 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3'
const IC_ARQ = 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15'
const IC_BAIXAR = 'M12 4v12M7 11l5 5 5-5M4 20h16'
const IC_LAPIS = 'M4 20l1-4.2L15.8 5a1.8 1.8 0 0 1 2.55 0l.65.65a1.8 1.8 0 0 1 0 2.55L8.2 19z'
const IC_VOL = 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11'
const IC_ENTRA = 'M4 18.5L20 5.5v13z'
const IC_SAI = 'M4 5.5v13h16z'
const IC_PAUSAS = 'M3 15h4l2.5-7h5L17 15h4'
const IC_SEM = 'M9 18V8.5M9 5.5L19 3.5V13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM4 3l16 18'

const mudar = useSonsIA.setState
const pt = (n: number, casas = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
/** 0:07 (ou 0:07,3). */
export const relogio = (s: number, decimo = false) => {
  const d = Math.round(Math.max(0, s) * 10) / 10
  return Math.floor(d / 60) + ':' + (decimo ? pt(d % 60) : String(Math.floor(d % 60))).padStart(decimo ? 4 : 2, '0')
}
/** O volume em palavras: até quanto (dB a partir da voz) cada uma vale. */
const FORCA = {
  trilha: [[-25, 'Bem discreta'], [-20, 'Discreta'], [-15, 'Equilibrada'], [-10, 'Presente'], [0, 'Forte']],
  efeito: [[-16, 'Bem discreto'], [-10, 'Discreto'], [-3, 'Equilibrado'], [2, 'Presente'], [9, 'Forte']],
} as const
export const forcaEmPalavras = (tipo: SomExtra['tipo'], v: number): string => FORCA[tipo].find(([ate]) => v <= ate)![1]
export const emDb = (v: number) => (v < 0 ? '−' : v ? '+' : '') + Math.abs(v) + ' dB'

export function AbaSons({ abas }: { abas: ReactNode }) {
  const aba = useSonsIA((s) => s.aba)
  const temTrilha = useEditor((s) => !!trilhaDe(s.sons))
  const nEfeitos = useEditor((s) => s.sons.filter((x) => x.tipo === 'efeito').length)
  const tudo = useRef<HTMLDivElement>(null)
  // (em tela baixa, quem rola é a coluna)
  useLayoutEffect(() => {
    tudo.current!.scrollTop = tudo.current!.parentElement!.scrollTop = 0
  }, [aba])
  return (
    <section className="pool mopool intpool sompool pr-local" aria-label="Trilha e Efeitos Sonoros">
      {abas}
      <div className="inttudo" ref={tudo}>
        <div className="mebarra">
          <Escolha
            rotulo="Trilha ou efeitos"
            atual={aba}
            escolher={(id) => mudar({ aba: id, outro: false, erro: '' })}
            opcoes={[
              { id: 'trilha', n: 'Trilha sonora', d: IC_NOTA, acesa: temTrilha, dica: 'A música de fundo do vídeo' },
              { id: 'efeito', n: <>Efeitos sonoros{nEfeitos > 0 && <small>{nEfeitos}</small>}</>, d: IC_ONDA, dica: 'Sons curtos num ponto do vídeo' },
            ]}
          />
        </div>
        {aba === 'trilha' ? <Trilha /> : <Efeitos />}
      </div>
    </section>
  )
}

// ---------- de onde vem o som ----------
/** Os dois caminhos: um arquivo do computador ou a Zivo IA. `grande` = ainda não há nenhum: o do computador ocupa a linha toda. */
function DeOnde({ tipo, grande, children }: { tipo: SomExtra['tipo']; grande?: boolean; children: [string, string] }) {
  const { lendo, criando, outro } = useSonsIA()
  const arq = useRef<HTMLInputElement>(null)
  return (
    <div className={'somde' + (grande ? ' asmum' : ' mais')}>
      <button type="button" className="pr-local" disabled={!!lendo} title="Um arquivo do seu computador (não sai dele)" onClick={() => arq.current!.click()}>
        <Traco d={IC_ARQ} />
        <b>{lendo === tipo ? 'Lendo o som…' : children[0]}</b>
        <small>MP3, WAV, M4A… do seu computador</small>
      </button>
      {!grande && (
        <button type="button" className={'pr-api' + (outro ? ' on' : '')} aria-expanded={outro} disabled={!!lendo || !!criando} onClick={() => mudar({ outro: !outro, erro: '' })}>
          <IconeIA />
          <b>{children[1]}</b>
        </button>
      )}
      <input
        ref={arq}
        type="file"
        accept={TIPOS_MUSICA}
        hidden
        onChange={(e) => {
          const a = e.target.files?.[0]
          e.target.value = ''
          if (a) void (tipo === 'trilha' ? usarMinhaMusica : usarMeuEfeito)(a)
        }}
      />
    </div>
  )
}

/** O cartão roxo em que se pede o som à IA. */
function ComIA({ titulo, nota, fecha, children }: { titulo: string; nota: string; fecha: boolean; children: ReactNode }) {
  return (
    <section className="asmia pr-api" aria-label={titulo}>
      <header>
        <IconeIA />
        <b>{titulo}</b>
        <small>{nota}</small>
        {fecha && (
          <button type="button" aria-label="Fechar" title="Fechar" onClick={() => mudar({ outro: false, erro: '' })}>
            <Traco d="M6 6l12 12M18 6L6 18" />
          </button>
        )}
      </header>
      {children}
    </section>
  )
}

/** O botão que chama a IA, com o custo (ou o que deu errado) logo embaixo. */
function Criar({ tipo, segundos, off, aoClicar, children }: { tipo: SomExtra['tipo']; segundos: number; off?: boolean; aoClicar: () => void; children: ReactNode }) {
  const { criando, pct, erro } = useSonsIA()
  const indo = criando === tipo
  const custo = somar({ nome: (tipo === 'trilha' ? 'Música' : 'Efeito') + ' de ' + segundos.toLocaleString('pt-BR') + ' s (ElevenLabs)', usd: estimarSom(tipo, segundos) })
  return (
    <div className="vzacao">
      <BotaoIA pct={indo ? pct : null} off={off || !!criando} aoClicar={aoClicar}>
        {indo ? (tipo === 'trilha' ? 'Compondo a trilha… ' : 'Criando o efeito… ') + Math.round(pct * 100) + '%' : children}
      </BotaoIA>
      {erro ? (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      ) : (
        <CustoEstimado est={custo} />
      )}
    </div>
  )
}

const IDS_CLIMA = Object.keys(CLIMAS) as Clima[]
function CriarTrilha({ fecha }: { fecha: boolean }) {
  const { clima, quer, criando } = useSonsIA()
  const { edDur } = useTrechos()
  return (
    <ComIA titulo="Criar com Zivo IA" nota="Escolha o clima da música" fecha={fecha && !criando}>
      <div className="asmclimas" role="radiogroup" aria-label="Clima da música">
        {IDS_CLIMA.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={k === clima} disabled={!!criando} title={CLIMAS[k].d} onClick={() => mudar({ clima: k })}>
            <svg viewBox={`0 0 ${LARG_CLIMA} ${ALT_CLIMA}`} preserveAspectRatio="none" aria-hidden="true">
              <path d={DESENHO_CLIMA[k]} />
            </svg>
            <b>{CLIMAS[k].n}</b>
          </button>
        ))}
      </div>
      <div className="vzcampo">
        <Traco d={IC_LAPIS} />
        <input
          type="text"
          value={quer}
          maxLength={MAX_TEXTO}
          disabled={!!criando}
          placeholder="Quer algo específico? Ex.: só piano"
          aria-label="O que mais a música deve ter (opcional)"
          onChange={(e) => mudar({ quer: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) void criarTrilha()
            else espacoToca(e)
          }}
        />
      </div>
      <Criar tipo="trilha" segundos={segundosDaTrilha(edDur)} aoClicar={() => void criarTrilha()}>
        Criar trilha <em>com Zivo IA</em>
      </Criar>
    </ComIA>
  )
}

// ---------- a trilha ----------
function Trilha() {
  const { outro, criando, erro } = useSonsIA()
  const lista = useCriados((s) => s.lista).filter((c) => c.tipo === 'trilha')
  const t = useEditor((s) => trilhaDe(s.sons))
  const m = useMistura()
  const c = t && lista.find((x) => x.id === t.som)
  const criar = !lista.length || outro || criando === 'trilha'
  return (
    <>
      <DeOnde tipo="trilha" grande={!lista.length}>
        {[lista.length ? 'Usar outra música' : 'Usar minha música', 'Criar com Zivo IA']}
      </DeOnde>
      {erro && !criar && (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      )}
      {criar && <CriarTrilha fecha={lista.length > 0} />}
      {lista.length > 0 && (lista.length > 1 || !c) && (
        <div className="asmlista" role="radiogroup" aria-label="A trilha do vídeo">
          <button type="button" role="radio" className="sem" aria-checked={!t} title="O vídeo fica sem música de fundo" onClick={() => usarTrilha(null)}>
            <Traco d={IC_SEM} />
            <b>Sem trilha</b>
          </button>
          {lista.map((x) => (
            <button key={x.id} type="button" role="radio" className={x.meu ? 'meu' : ''} aria-checked={t?.som === x.id} title={x.nome} onClick={() => usarTrilha(x.id)}>
              <MiniOnda c={x} />
              <b>{x.nome}</b>
            </button>
          ))}
        </div>
      )}
      {t && c && m?.trilha && <AjustarTrilha t={t} c={c} m={m} />}
    </>
  )
}

const MiniOnda = ({ c }: { c: Criado | undefined }) => (
  <svg viewBox="0 0 88 34" preserveAspectRatio="none" aria-hidden="true">
    <path d={c?.barras.map((h, k) => barra(2 + k * 4, Math.max(0.05, h) * 15, 17)).join('')} />
  </svg>
)

/** Escreve num elemento, umas doze vezes por segundo, onde a agulha está (variáveis do CSS: nada se redesenha). */
export function useAcompanha(ref: React.RefObject<HTMLElement | null>, escrever: (el: HTMLElement, x: number, tocando: boolean) => void) {
  const fn = useRef(escrever)
  useEffect(() => {
    fn.current = escrever
  })
  useEffect(() => {
    let antes = NaN
    const passo = () => {
      const p = previaAtual.p
      if (!ref.current || !p) return
      const tocando = !p.paused
      const x = agulhaNoVideo() + (tocando ? 1e6 : 0)
      if (x === antes) return
      antes = x
      fn.current(ref.current, agulhaNoVideo(), tocando)
    }
    passo()
    const id = setInterval(passo, 80)
    return () => clearInterval(id)
  }, [ref])
}

function AjustarTrilha({ t, c, m }: { t: SomExtra; c: Criado; m: Mistura }) {
  const tocando = useSonsIA((s) => s.ouvindo === 'trilha')
  const tr = m.trilha!
  const dura = c.som.l.length / SR_SONS
  const v = t.vol
  const sobe = t.sobe !== false
  /** A ponta em que a troca com a abertura (ou com o encerramento) manda. */
  const daVinheta = (lado: 'abre' | 'fecha') => (
    <button type="button" className="asmtroca" title={'A troca com o som ' + (lado === 'abre' ? 'da abertura' : 'do encerramento') + ' manda aqui'} onClick={() => abrirIntro(lado, 'som')}>
      <Traco d="M3.5 7c6.5 0 9.5 10 17 10M3.5 17c6.5 0 9.5-10 17-10" />
      <span>
        {lado === 'abre' ? 'Entra' : 'Acaba'} na troca com {lado === 'abre' ? 'a abertura' : 'o encerramento'}
        <small>Ajustar {lado === 'abre' ? 'na abertura' : 'no encerramento'}</small>
      </span>
    </button>
  )
  return (
    <div className="asmduas">
      <section className={'asmmus' + (c.meu ? ' meu' : '')} aria-label={'Trilha: ' + c.nome}>
        <header>
          <button type="button" className="asmtoca" aria-label={tocando ? 'Pausar' : 'Ouvir a trilha'} title={tocando ? 'Pausar' : 'Ouvir com o vídeo, a partir da agulha'} onClick={() => ouvirSom('trilha')}>
            <IconeTocar tocando={tocando} />
          </button>
          <span>
            <b>{c.nome}</b>
            <small>
              {c.meu ? 'Do seu computador' : 'Criada com Zivo IA'} · {relogio(dura)}
              {tr.volta && <i title="A música é mais curta que o vídeo: ela volta ao começo sem emenda">repete</i>}
            </small>
          </span>
          {!c.meu && (
            <button type="button" className="mebt tira baixa" title="Baixar a música (WAV)" aria-label="Baixar a música" onClick={() => baixarArquivo(wavEstereo(c.som.l, c.som.r, SR_SONS), nomeDeArquivo(c.nome))}>
              <Traco d={IC_BAIXAR} />
            </button>
          )}
          <button type="button" className="mebt tira" title="Tirar a trilha do vídeo (Delete)" aria-label="Tirar a trilha do vídeo" onClick={() => tirarSom('trilha')}>
            <IconeLixeira />
          </button>
        </header>
        <MusicaInteira t={t} c={c} tr={tr} />
      </section>
      <NoVideo t={t} c={c} m={m} />
      <div className="mereguas asmaj">
        <Regua
          d={IC_VOL} nome="Volume" nota={forcaEmPalavras('trilha', v)} txt={emDb(v)} v={v - VOL_SOM.trilha.min} min={0} max={VOL_SOM.trilha.max - VOL_SOM.trilha.min} step={1}
          title="Em relação ao volume da voz" aria-label="Volume da trilha" mudar={(x) => mudarSom('trilha', { vol: x + VOL_SOM.trilha.min })}
        />
        {m.trilha!.pausas ? (
          <button type="button" role="switch" aria-checked={sobe} className={'asmliga' + (sobe ? ' on' : '')} title="A música cresce quando ninguém fala" onClick={() => mudarSom('trilha', { sobe: !sobe })}>
            <Traco d={IC_PAUSAS} />
            <span>
              Subir nas pausas<small>Cresce quando ninguém fala</small>
            </span>
            <i className="vzchave" aria-hidden="true" />
          </button>
        ) : null}
        {tr.entra == null ? daVinheta('abre') : <Ponta d={IC_ENTRA} nome="Entra aos poucos" v={t.entra ?? ENTRA} seco="de uma vez" rotulo="Em quanto tempo a trilha entra" mudar={(entra) => mudarSom('trilha', { entra })} />}
        {tr.sai == null ? daVinheta('fecha') : <Ponta d={IC_SAI} nome="Some no fim" v={t.sai ?? SAI} seco="de uma vez" rotulo="Em quanto tempo a trilha some" mudar={(sai) => mudarSom('trilha', { sai })} />}
      </div>
    </div>
  )
}
const Ponta = ({ d, nome, v, seco, rotulo, mudar }: { d: string; nome: string; v: number; seco: string; rotulo: string; mudar: (v: number) => void }) => (
  <Regua d={d} nome={nome} txt={v < 0.05 ? seco : pt(v) + ' s'} v={v} min={0} max={PONTA_MAX} step={0.1} aria-label={rotulo} mudar={mudar} />
)
const nomeDeArquivo = (n: string) => 'trilha_' + n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '.wav'

/** A música inteira: clicar ou arrastar muda o ponto em que ela começa, e a agulha dela anda enquanto o vídeo toca. */
function MusicaInteira({ t, c, tr }: { t: SomExtra; c: Criado; tr: NonNullable<Mistura['trilha']> }) {
  const ref = useRef<HTMLDivElement>(null)
  const dura = c.som.l.length / SR_SONS
  const o = ondaDo(c.som, SR_SONS)
  const forca = useCallback((a: number, b: number) => 0.06 + 0.94 * Math.pow(forcaEntre(o, a * dura, b * dura), 0.8), [o, dura])
  const pula = pulaDe(t, c.som, SR_SONS)
  const [puxa, setPuxa] = useState<number | null>(null)
  const x = puxa ?? pula
  useAcompanha(ref, (el, ag, tocando) => {
    const nela = tocando && ag >= tr.desde && ag < tr.ate
    el.style.setProperty('--ag', String(nela ? naVolta(tr.volta, Math.max(0, Math.round((ag - tr.zero) * SR_SONS))) / c.som.l.length : -1))
  })
  const por = (s: number) => {
    const y = Math.round(Math.max(0, Math.min(dura - 1, s)) * 10) / 10
    mudarSom('trilha', { pula: y || undefined })
    return y
  }
  const pegar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const em = (ev: { clientX: number }) => {
      const s = Math.max(0, Math.min(dura - 1, ((ev.clientX - r.left) / r.width) * dura))
      return s < dura * 0.012 ? 0 : s
    }
    previaAtual.p?.pause()
    el.setPointerCapture(e.pointerId)
    setPuxa(em(e))
    const mover = (ev: globalThis.PointerEvent) => setPuxa(em(ev))
    const largar = (ev: globalThis.PointerEvent) => {
      el.removeEventListener('pointermove', mover)
      el.removeEventListener('pointerup', largar)
      el.removeEventListener('pointercancel', largar)
      setPuxa(null)
      if (ev.type !== 'pointerup') return
      por(em(ev))
      ouvirSom('trilha', tr.desde)
    }
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', largar)
    el.addEventListener('pointercancel', largar)
  }
  return (
    <>
      <div className={'asmonda' + (puxa != null ? ' puxando' : '')} ref={ref} style={{ '--x': x / dura } as CSSProperties} title="Clique ou arraste para escolher onde a música começa" onPointerDown={pegar}>
        <OndaBarras forca={forca} />
        <i className="fora" aria-hidden="true" />
        <i className="ag" aria-hidden="true" />
        <span
          role="slider"
          tabIndex={0}
          aria-label="Em que ponto a música começa"
          aria-valuemin={0}
          aria-valuemax={Math.round(dura)}
          aria-valuenow={Math.round(x)}
          aria-valuetext={relogio(x, true)}
          onKeyDown={(e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!d) return
            e.preventDefault()
            e.stopPropagation()
            por(pula + d * (e.shiftKey ? 5 : 0.5))
          }}
        />
      </div>
      <p className="asmcomeca">
        <span>
          {x ? (
            <>
              A música começa em <b>{relogio(x, true)}</b>
            </>
          ) : (
            'A música começa do início. Arraste no desenho para mudar'
          )}
        </span>
        {pula > 0 && puxa == null && (
          <button type="button" onClick={() => por(0)}>
            Voltar ao início
          </button>
        )}
      </p>
    </>
  )
}

/** Onde a trilha toca no vídeo: o bloco anda, as pontas cortam e os dois pontos do alto mudam a entrada e a saída. */
function NoVideo({ t, c, m }: { t: SomExtra; c: Criado; m: Mistura }) {
  const ref = useRef<HTMLDivElement>(null)
  const { ranges, edDur } = useTrechos()
  const { parte, ima } = useArrasteTrilha()
  const tr = m.trilha!
  const inteira = t.ini == null && t.fim == null && !t.pula
  useAcompanha(ref, (el, ag) => el.style.setProperty('--ag', String(ag / edDur)))
  const ir = (clientX: number | null) => {
    const r = ref.current!.getBoundingClientRect()
    if (clientX != null) previaAtual.p?.irPara(ed2src(ranges, Math.max(0, Math.min(edDur - 0.01, ((clientX - r.left) / r.width) * edDur))), true)
  }
  return (
    <section className="asmvid" aria-label="Onde a trilha toca no vídeo">
      <header>
        <b>No vídeo</b>
        <small>
          de {relogio(tr.desde, true)} a {relogio(tr.ate, true)}
        </small>
      </header>
      {/* clicar em qualquer ponto leva a agulha para lá */}
      <div className={'asmfaixa' + (parte ? ' puxando' : '')} ref={ref} onPointerDown={(e) => e.button === 0 && ir(e.clientX)}>
        {ranges.map(
          (r) =>
            r.vazio && (
              <i key={r.vazio} className="vin" title={r.vazio === 'abre' ? 'Abertura' : 'Encerramento'} style={{ left: (r.acc / edDur) * 100 + '%', width: ((r.e - r.s) / edDur) * 100 + '%' }} />
            ),
        )}
        <BlocoTrilha c={c} m={m} faixa={() => ref.current!} aoClicar={ir} dica="Arraste para mudar a trilha de lugar (Alt solta do ímã)" />
        {ima != null && <i className="ima" style={{ left: (ima / edDur) * 100 + '%' }} />}
        <i className="ag" aria-hidden="true" />
      </div>
      <div className="asmbts" role="group" aria-label="Mudar o lugar da trilha">
        <button type="button" title="A trilha passa a começar onde a agulha está" onClick={() => levarPonta('ini', agulhaNoVideo())}>
          Começar na agulha
        </button>
        <button type="button" title="A trilha passa a terminar onde a agulha está" onClick={() => levarPonta('fim', agulhaNoVideo())}>
          Terminar na agulha
        </button>
        <button type="button" disabled={inteira} title="Do começo ao fim do vídeo, desde a primeira nota" onClick={ocuparVideo}>
          Vídeo todo
        </button>
      </div>
    </section>
  )
}

const ALCAS: [ParteTrilha, string][] = [
  ['ini', 'Começo da trilha'],
  ['fim', 'Fim da trilha'],
]
/** A altura das barras da trilha entre dois pontos do vídeo (s): a força da música no que toca ali, com a entrada, a saída e as subidas. */
export function useBarrasDaTrilha(som: Criado['som'] | undefined, tr: NonNullable<Mistura['trilha']>, x0: number, x1: number): (a: number, b: number) => number {
  return useMemo(() => {
    if (!som) return () => 0
    const o = ondaDo(som, SR_SONS)
    const len = x1 - x0
    // (o ponto mais alto enche a faixa: a procura é fina o bastante para achar a subida de uma mídia curta num vídeo longo)
    const n = Math.min(3000, Math.max(64, Math.ceil(len * 3)))
    let alto = 1e-6
    for (let k = 0; k < n; k++) alto = Math.max(alto, tr.ganho(x0 + ((k + 0.5) / n) * len))
    return (a: number, b: number) => {
      const [x, y] = [x0 + a * len, x0 + b * len]
      const s = naVolta(tr.volta, Math.max(0, Math.round((x - tr.zero) * SR_SONS))) / SR_SONS
      return Math.pow(forcaEntre(o, s, s + (y - x)), 0.8) * Math.pow(Math.min(1, tr.ganho((x + y) / 2) / alto), 0.6)
    }
  }, [som, tr, x0, x1])
}

/** O bloco da trilha com o desenho do que toca, as alças das pontas e os pontos da entrada e da saída (aqui e na linha do tempo aberta). */
interface PropsBloco {
  c: Criado | undefined
  m: Mistura
  /** O elemento que vai do começo ao fim do vídeo. */
  faixa: () => HTMLElement
  /** O clique sem arrastar, com o ponto dele (null = pelo teclado). */
  aoClicar: (clientX: number | null) => void
  aoMenu?: (e: React.MouseEvent) => void
  on?: boolean
  dica: string
  children?: ReactNode
}
export function BlocoTrilha({ c, m, faixa, aoClicar, aoMenu, on, dica, children }: PropsBloco) {
  const tr = m.trilha!
  const { parte } = useArrasteTrilha()
  const len = tr.ate - tr.desde
  const forca = useBarrasDaTrilha(c?.som, tr, tr.desde, tr.ate)
  const pc = (x: number) => (x / m.dur) * 100 + '%'
  const tecla = (p: ParteTrilha) => (e: KeyboardEvent) => teclaTrilha(e, p)
  return (
    <div className={'asmbloco' + (c?.meu ? ' meu' : '') + (on ? ' on' : '') + (parte ? ' arr p-' + parte : '')} style={{ left: pc(tr.desde), width: pc(len) }} onContextMenu={aoMenu}>
      <OndaBarras forca={forca} />
      <button
        type="button"
        className="corpo"
        aria-label={'Trilha ' + tr.nome + ': mudar de lugar'}
        title={dica}
        onPointerDown={(e) => pegarTrilha(e, 'corpo', faixa(), () => aoClicar(e.clientX))}
        onClick={(e) => e.detail === 0 && aoClicar(null)}
        onKeyDown={tecla('corpo')}
      >
        {children}
      </button>
      {ALCAS.map(([p, nome]) => (
        <span
          key={p} className={'ponta ' + p} role="slider" tabIndex={0} aria-label={nome} aria-valuemin={0} aria-valuemax={Math.round(m.dur)} aria-valuenow={Math.round(p === 'ini' ? tr.desde : tr.ate)}
          aria-valuetext={relogio(p === 'ini' ? tr.desde : tr.ate, true)} title={nome + ': arraste'} onPointerDown={(e) => pegarTrilha(e, p, faixa())} onKeyDown={tecla(p)}
        />
      ))}
      {tr.entra != null && <Some p="entra" s={tr.entra} len={len} faixa={faixa} />}
      {tr.sai != null && <Some p="sai" s={tr.sai} len={len} faixa={faixa} />}
    </div>
  )
}
/** O ponto que muda em quanto tempo a trilha entra (ou some), com a rampa desenhada. */
function Some({ p, s, len, faixa }: { p: 'entra' | 'sai'; s: number; len: number; faixa: () => HTMLElement }) {
  const nome = p === 'entra' ? 'Entra aos poucos' : 'Some no fim'
  return (
    <span className={'rampa ' + p} style={{ width: (s / len) * 100 + '%' }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="sombra" d={p === 'entra' ? 'M0 0H100L0 100Z' : 'M100 0H0L100 100Z'} />
        <path className="risco" d={p === 'entra' ? 'M0 100L100 0' : 'M0 0L100 100'} />
      </svg>
      <i role="slider" tabIndex={0} aria-label={nome} aria-valuemin={0} aria-valuemax={PONTA_MAX} aria-valuenow={Math.round(s * 10) / 10} aria-valuetext={pt(s) + ' s'} title={nome + ': ' + pt(s) + ' s (arraste)'} onPointerDown={(e) => pegarTrilha(e, p, faixa())} onKeyDown={(e) => teclaTrilha(e, p)} />
    </span>
  )
}

// ---------- os efeitos ----------
function Efeitos() {
  const { outro, criando, erro, sel } = useSonsIA()
  const { fontes, ranges, edDur } = useTrechos()
  const sons = useEditor((s) => s.sons)
  const somMotion = useMotion((s) => s.somOn)
  const lista = sons
    .filter((s) => s.tipo === 'efeito')
    .map((s) => ({ s, x: ondeEntra(s, fontes, ranges, edDur) }))
    .sort((a, b) => (a.x ?? Infinity) - (b.x ?? Infinity))
  const criar = !lista.length || outro || criando === 'efeito'
  return (
    <>
      <DeOnde tipo="efeito">{['Usar um som meu', 'Criar com Zivo IA']}</DeOnde>
      {erro && !criar && (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      )}
      {criar && <CriarEfeito fecha={lista.length > 0} />}
      {lista.length > 0 && (
        <section className="asmefs" aria-label="Os efeitos do vídeo">
          <Passo nota="Clique para ouvir">Efeitos do vídeo</Passo>
          <ul>
            {lista.map(({ s, x }) => (
              <ItemEfeito key={s.id} s={s} x={x} on={s.id === sel} />
            ))}
          </ul>
        </section>
      )}
      <Chave on={somMotion} mudar={alternarSom} rotulo="Os sons que os motions fazem ao entrar">
        Sons dos motions
      </Chave>
    </>
  )
}

/** Um efeito do vídeo: tocar, onde ele entra e, com ele escolhido, os ajustes. x = onde ele toca (s do vídeo; null = num trecho cortado). */
function ItemEfeito({ s, x, on }: { s: SomExtra; x: number | null; on: boolean }) {
  const c = useCriados((e) => e.lista.find((y) => y.id === s.som))
  const toca = useSonsIA((e) => e.ouvindo === s.id)
  return (
    <li className={(on ? 'on' : '') + (c?.meu ? ' meu' : '')}>
      <button
        type="button"
        aria-expanded={on}
        title={toca ? 'Pausar' : 'Ouvir no lugar dele'}
        onClick={() => {
          mudar({ sel: s.id })
          ouvirSom(s.id)
        }}
      >
        <span className="asmtoca">
          <IconeTocar tocando={toca} />
        </span>
        <b>{s.nome}</b>
        <MiniOnda c={c} />
        <time>{x == null ? 'cortado' : relogio(x, true)}</time>
      </button>
      {on && <AjustarEfeito s={s} />}
    </li>
  )
}

/** Os controles de um som da linha do tempo, na aba Controle de Efeitos: a trilha ou um efeito. */
export function ControleSom({ id }: { id: string }) {
  const s = useEditor((e) => e.sons.find((x) => x.id === id))
  const c = useCriados((e) => e.lista.find((x) => x.id === s?.som))
  const m = useMistura()
  const { fontes, ranges, edDur } = useTrechos()
  if (!s) return null
  const trilha = s.tipo === 'trilha'
  return (
    <>
      {trilha ? (
        c && m?.trilha && <AjustarTrilha t={s} c={c} m={m} />
      ) : (
        <section className="asmefs" aria-label="Efeito sonoro">
          <ul>
            <ItemEfeito s={s} x={ondeEntra(s, fontes, ranges, edDur)} on />
          </ul>
        </section>
      )}
      <button type="button" className="mebt ceoutro" onClick={() => abrirSons(trilha ? 'trilha' : id)}>
        <Traco d={trilha ? IC_NOTA : IC_ONDA} />
        {trilha ? 'Trocar a música' : 'Outros efeitos sonoros'}
      </button>
    </>
  )
}

function AjustarEfeito({ s }: { s: SomExtra }) {
  const { min, max } = VOL_SOM.efeito
  return (
    <div className="asmefaj">
      <Regua d={IC_VOL} nome="Volume" nota={forcaEmPalavras('efeito', s.vol)} txt={emDb(s.vol)} v={s.vol - min} min={0} max={max - min} step={1} title="Em relação ao volume da voz" aria-label="Volume do efeito" mudar={(v) => mudarSom(s.id, { vol: v + min })} />
      <div>
        <button type="button" className="mebt" title="O efeito vai para onde a agulha está" onClick={() => moverEfeito(s.id, agulhaNoVideo())}>
          Levar para a agulha
        </button>
        <button type="button" className="mebt" title="O mesmo efeito outra vez, onde a agulha está: não custa" onClick={() => porEfeito(s.som)}>
          Repetir na agulha
        </button>
        <button type="button" className="mebt tira" title="Tirar este efeito do vídeo (Delete)" aria-label="Tirar este efeito do vídeo" onClick={() => tirarSom(s.id)}>
          <IconeLixeira />
        </button>
      </div>
    </div>
  )
}

function CriarEfeito({ fecha }: { fecha: boolean }) {
  const { efeito, descreve, seg, criando } = useSonsIA()
  const criados = useCriados((s) => s.lista)
  const p = pedidoDeEfeito({ efeito, descreve, seg }, criados)
  // o efeito que já foi criado entra de novo sem custo; "outra versão" pede um novo à IA
  const [novo, setNovo] = useState('')
  const ja = p?.ja && novo !== p.texto ? p.ja : undefined
  const criar = () => void criarEfeito()
  // os que saíram do vídeo (ou vieram do computador) continuam à mão
  const noVideo = useEditor((s) => s.sons)
  const guardados = criados.filter((c) => c.tipo === 'efeito' && !noVideo.some((s) => s.som === c.id))
  return (
    <ComIA titulo="Criar com Zivo IA" nota="Entra onde a agulha está" fecha={fecha && !criando}>
      {guardados.length > 0 && (
        <div className="asmguarda" role="group" aria-label="Já criados neste vídeo">
          {guardados.map((c) => (
            <button key={c.id} type="button" title={'Pôr “' + c.nome + '” na agulha: não custa'} onClick={() => porEfeito(c.id)}>
              <Traco d="M12 6v12M6 12h12" />
              {c.nome}
            </button>
          ))}
        </div>
      )}
      <div className="asmprontos" role="radiogroup" aria-label="Efeitos prontos">
        {(Object.keys(EFEITOS) as Efeito[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={k === efeito} disabled={!!criando} onClick={() => mudar({ efeito: k })}>
            <Traco d={IC_EFEITO[k]} />
            <b>{EFEITOS[k].n}</b>
            {criados.some((c) => c.pedido === EFEITOS[k].pede) && <i title="Já criado neste vídeo: usar de novo não custa" />}
          </button>
        ))}
      </div>
      <div className="vzcampo">
        <Traco d={IC_LAPIS} />
        <input
          type="text"
          value={descreve}
          maxLength={MAX_TEXTO}
          disabled={!!criando}
          placeholder="Ou descreva o som que você quer"
          aria-label="Descrição do efeito"
          onFocus={() => descreve.trim() && mudar({ efeito: '' })}
          onChange={(e) => mudar({ descreve: e.target.value, efeito: '' })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) (ja ? () => porEfeito(ja.id) : criar)()
            else espacoToca(e)
          }}
        />
        {!efeito && descreve.trim() && (
          <span className="asmsegs" role="group" aria-label="Duração do efeito">
            {[1, 3, 8].map((n) => (
              <button key={n} type="button" aria-pressed={n === seg} disabled={!!criando} onClick={() => mudar({ seg: n })}>
                {n} s
              </button>
            ))}
          </span>
        )}
      </div>
      {ja ? (
        <div className="vzacao">
          <button type="button" className="vzoutra asmja" onClick={() => porEfeito(ja.id)}>
            Pôr na agulha
          </button>
          <button type="button" className="vzlink" onClick={() => setNovo(p!.texto)}>
            Criar outra versão
          </button>
        </div>
      ) : (
        <Criar tipo="efeito" segundos={p?.segundos ?? 0} off={!p} aoClicar={criar}>
          {p?.ja ? 'Criar outra versão' : 'Criar efeito'} <em>na agulha</em>
        </Criar>
      )}
    </ComIA>
  )
}
