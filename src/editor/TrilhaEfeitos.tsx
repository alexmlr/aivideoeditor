// "Trilha e efeitos", no "Melhorar com IA" do Tratamento de áudio: a música de fundo e os efeitos sonoros que a IA cria a
// partir de um clima ou de um texto (sonsIA.ts). Cada um tem duas vistas: criar e, com algo criado, ajustar o que está no
// vídeo. Os sons também aparecem na faixa roxa da linha do tempo (FaixaSons.tsx); em Mídias, a janela dela (JanelaSom.tsx) usa
// as mesmas peças.
import { useEffect, useRef, useState } from 'react'
import { ondeEntra, VOL_SOM, type SomExtra } from '../core/audio/sons'
import { useTrechos } from './agora'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { ALT_CLIMA, DESENHO_CLIMA, IC_EFEITO, LARG_CLIMA } from './desenhosSom'
import { barra } from './desenhosVoz'
import { estimarSom, somar } from './estimativaIA'
import { espacoToca } from './painelVoz'
import {
  CLIMAS, criarEfeito, criarTrilha, EFEITOS, MAX_TEXTO, mudarSom, ouvirSom, pedidoDeEfeito, porEfeito, segundosDaTrilha, tirarSom, trilhaDe, usarTrilha, useSonsIA, type Clima, type Efeito,
} from './sonsIA'
import { criado, useCriados, useMistura, type Criado } from './sonsVideo'
import { useEditor } from './store'

const LAPIS = 'M4 20l1-4.2L15.8 5a1.8 1.8 0 0 1 2.55 0l.65.65a1.8 1.8 0 0 1 0 2.55L8.2 19z'
const LIXEIRA = 'M5 7.5h14M10 7.5V5h4v2.5M7 7.5l.8 11.5h8.4L17 7.5M10.5 11v4.8M13.5 11v4.8'
const fmtT = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const mudar = useSonsIA.setState

const IDS_CLIMA = Object.keys(CLIMAS) as Clima[]
/** Quantos climas cabem de uma vez no painel. */
const POR_VEZ = 6

export function TrilhaEfeitos() {
  const { aba, outro, clima } = useSonsIA()
  const [parte, setParte] = useState(Math.floor(IDS_CLIMA.indexOf(clima) / POR_VEZ))
  const efeitos = useEditor((s) => s.sons.filter((x) => x.tipo === 'efeito').length)
  const temTrilha = useCriados((s) => s.lista.some((c) => c.tipo === 'trilha'))
  const tem = aba === 'trilha' ? temTrilha : efeitos > 0
  const criar = outro || !tem
  return (
    <>
      <div className="vzduas">
        <div className="vzpar" role="group" aria-label="O que criar">
          {(['trilha', 'efeito'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={aba === k} onClick={() => mudar({ aba: k, outro: false, erro: '' })}>
              {k === 'trilha' ? 'Trilha' : 'Efeitos'}
              {k === 'efeito' && efeitos > 0 && <small>{efeitos}</small>}
            </button>
          ))}
        </div>
        {aba === 'trilha' && criar && (
          <button type="button" className="vzoutra vzmais" title="Ver os outros climas" onClick={() => setParte(1 - parte)}>
            <Traco d={parte ? 'M14 6.5L8.5 12l5.5 5.5' : 'M10 6.5l5.5 5.5-5.5 5.5'} />
            <span>{parte ? 'Os primeiros' : 'Mais climas'}</span>
          </button>
        )}
        {tem && (
          <button type="button" className="vzoutra" onClick={() => mudar({ outro: !outro, erro: '' })}>
            {!outro && <Traco d="M12 6v12M6 12h12" />}
            {outro ? 'Voltar' : aba === 'trilha' ? 'Criar outra' : 'Criar outro'}
          </button>
        )}
      </div>
      {aba === 'trilha' ? criar ? <CriarTrilha parte={parte} /> : <Trilhas /> : criar ? <CriarEfeito /> : <Efeitos />}
    </>
  )
}

/** O botão que chama a IA, com o custo (ou o que deu errado) logo embaixo. */
function Criar({ tipo, segundos, off, aoClicar, children }: { tipo: SomExtra['tipo']; segundos: number; off?: boolean; aoClicar: () => void; children: React.ReactNode }) {
  const { criando, pct, erro } = useSonsIA()
  const indo = criando === tipo
  const custo = somar({ nome: (tipo === 'trilha' ? 'Música' : 'Efeito') + ' de ' + segundos.toLocaleString('pt-BR') + ' s (ElevenLabs)', usd: estimarSom(tipo, segundos) })
  return (
    <div className="vzacao">
      <BotaoIA pct={indo ? pct : null} off={off || !!criando} aoClicar={aoClicar}>
        {indo ? (tipo === 'trilha' ? 'Compondo a trilha… ' : 'Criando o efeito… ') + Math.round(pct * 100) + '%' : children}
      </BotaoIA>
      {erro ? <p className="vzerro" role="alert" title={erro}>{erro}</p> : <CustoEstimado est={custo} />}
    </div>
  )
}

/** parte = só seis dos climas (os primeiros ou os outros). */
export function CriarTrilha({ parte }: { parte?: number }) {
  const { clima, quer, criando } = useSonsIA()
  const { edDur } = useTrechos()
  return (
    <>
      <div className="vzcartoes vzclimas" role="group" aria-label="Clima da música">
        {(parte == null ? IDS_CLIMA : IDS_CLIMA.slice(parte * POR_VEZ, (parte + 1) * POR_VEZ)).map((k) => (
          <button key={k} type="button" aria-pressed={k === clima} disabled={!!criando} title={CLIMAS[k].d} onClick={() => mudar({ clima: k })}>
            <svg viewBox={`0 0 ${LARG_CLIMA} ${ALT_CLIMA}`} preserveAspectRatio="none" aria-hidden="true">
              <path d={DESENHO_CLIMA[k]} />
            </svg>
            <b>{CLIMAS[k].n}</b>
          </button>
        ))}
      </div>
      <div className="vzcampo">
        <Traco d={LAPIS} />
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
      <Criar tipo="trilha" segundos={segundosDaTrilha(edDur)} aoClicar={criarTrilha}>
        Criar trilha <em>com IA</em>
      </Criar>
    </>
  )
}

function CriarEfeito() {
  const { efeito, descreve, seg, criando } = useSonsIA()
  const criados = useCriados((s) => s.lista)
  const p = pedidoDeEfeito({ efeito, descreve, seg }, criados)
  // o efeito que já foi criado entra de novo sem custo; "outra versão" pede um novo à IA
  const [novo, setNovo] = useState('')
  const ja = p?.ja && novo !== p.texto ? p.ja : undefined
  const criar = () => void criarEfeito()
  return (
    <>
      <div className="vzcartoes vzefeitos" role="group" aria-label="Efeitos prontos">
        {(Object.keys(EFEITOS) as Efeito[]).map((k) => (
          <button key={k} type="button" aria-pressed={k === efeito} disabled={!!criando} onClick={() => mudar({ efeito: k })}>
            <Traco d={IC_EFEITO[k]} />
            <b>{EFEITOS[k].n}</b>
            {criados.some((c) => c.pedido === EFEITOS[k].pede) && <i title="Já criado neste vídeo: usar de novo não custa" />}
          </button>
        ))}
      </div>
      <div className="vzcampo">
        <Traco d={LAPIS} />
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
          <span className="vzsegs" role="group" aria-label="Duração do efeito">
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
          <button type="button" className="vzoutra grande" onClick={() => porEfeito(ja.id)}>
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
    </>
  )
}

/** Um som criado: o desenho dele, o nome e, no efeito, onde ele entra. */
function CartaoSom({ c, nome, onde, on, toca, aoClicar }: { c?: Criado; nome: string; onde?: string; on: boolean; toca: boolean; aoClicar: () => void }) {
  return (
    <button type="button" className={(toca ? 'toca' : '') + (c?.meu ? ' meu' : '')} aria-pressed={on} title={nome} onClick={aoClicar}>
      <svg viewBox="0 0 88 34" preserveAspectRatio="none" aria-hidden="true">
        <path d={c?.barras.map((h, k) => barra(2 + k * 4, Math.max(0.05, h) * 15, 17)).join('')} />
      </svg>
      <span>
        <i aria-hidden="true" />
        <b>{nome}</b>
        {onde && <small>{onde}</small>}
      </span>
    </button>
  )
}
/** Os cartões numa linha só: a roda do mouse anda por ela, e o escolhido fica à vista. */
function Cartoes({ rotulo, on, children }: { rotulo: string; on: string | undefined; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [on])
  return (
    <div className="vzcartoes vzsons" role="group" aria-label={rotulo} ref={ref} onWheel={(e) => ref.current!.scrollBy({ left: e.deltaY })}>
      {children}
    </div>
  )
}

/** O volume em palavras: até quanto (dB a partir da voz) cada uma vale. */
const FORCA = {
  trilha: [[-25, 'Bem discreta'], [-20, 'Discreta'], [-15, 'Equilibrada'], [-10, 'Presente'], [0, 'Forte']],
  efeito: [[-16, 'Bem discreto'], [-10, 'Discreto'], [-3, 'Equilibrado'], [2, 'Presente'], [9, 'Forte']],
} as const
export function VolumeSom({ tipo, s }: { tipo: SomExtra['tipo']; s: SomExtra | undefined }) {
  const { min, max, padrao } = VOL_SOM[tipo]
  const v = s?.vol ?? padrao
  return (
    <label className="vzforca" style={{ '--p': ((v - min) / (max - min)) * 100 + '%' } as React.CSSProperties}>
      <span>Volume</span>
      <output>
        {FORCA[tipo].find(([ate]) => v <= ate)![1]} <small>{(v < 0 ? '−' : v ? '+' : '') + Math.abs(v)} dB</small>
      </output>
      <input type="range" min={min} max={max} step={1} value={v} disabled={!s} aria-label={tipo === 'trilha' ? 'Volume da trilha' : 'Volume do efeito'} title="Em relação ao volume da voz" onChange={(e) => s && mudarSom(s.id, { vol: +e.target.value })} />
    </label>
  )
}

export function Trilhas() {
  const lista = useCriados((s) => s.lista)
  const t = useEditor((s) => trilhaDe(s.sons))
  const ouvindo = useSonsIA((s) => s.ouvindo === 'trilha')
  const sobe = t?.sobe !== false
  // (os cortes tiram os silêncios: quase sempre não sobra pausa nenhuma, e a chave não mudaria nada)
  const pausas = useMistura()?.trilha?.pausas
  return (
    <>
      <Cartoes rotulo="A trilha do vídeo" on={t?.som}>
        <button type="button" className="era" aria-pressed={!t} onClick={() => usarTrilha(null)}>
          <Traco d="M9 18V8.5M9 5.5L19 3.5V13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM4 3l16 18" />
          <span>
            <b>Sem trilha</b>
          </span>
        </button>
        {lista.map((c) => c.tipo === 'trilha' && <CartaoSom key={c.id} c={c} nome={c.nome} on={t?.som === c.id} toca={ouvindo && t?.som === c.id} aoClicar={() => usarTrilha(c.id)} />)}
      </Cartoes>
      <div className="vzajusta">
        <VolumeSom tipo="trilha" s={t} />
        {pausas && (
          <button type="button" role="switch" aria-checked={sobe} className="vzliga2" onClick={() => mudarSom('trilha', { sobe: !sobe })}>
            <i className="vzchave" aria-hidden="true" />
            <span>
              <b>Subir nas pausas</b>
              <small>A música cresce quando ninguém fala</small>
            </span>
          </button>
        )}
      </div>
    </>
  )
}

function Efeitos() {
  const { sel, ouvindo } = useSonsIA()
  const { fontes, ranges, edDur } = useTrechos()
  const sons = useEditor((s) => s.sons)
  const lista = sons
    .filter((s) => s.tipo === 'efeito')
    .map((s) => ({ s, x: ondeEntra(s, fontes, ranges, edDur) }))
    .sort((a, b) => (a.x ?? Infinity) - (b.x ?? Infinity))
  const atual = (lista.find((y) => y.s.id === sel) ?? lista[lista.length - 1]).s
  return (
    <>
      <Cartoes rotulo="Os efeitos do vídeo" on={atual.id}>
        {lista.map(({ s, x }) => (
          <CartaoSom
            key={s.id} c={criado(s.som)} nome={s.nome} onde={x == null ? 'cortado' : fmtT(x)} on={s === atual} toca={ouvindo === s.id}
            aoClicar={() => {
              mudar({ sel: s.id })
              ouvirSom(s.id)
            }}
          />
        ))}
      </Cartoes>
      <div className="vzajusta">
        <VolumeSom tipo="efeito" s={atual} />
        <div className="vzbotoes">
          <button type="button" className="vzoutra" title="O mesmo efeito outra vez, onde a agulha está: não custa" onClick={() => porEfeito(atual.som)}>
            Repetir <em>na agulha</em>
          </button>
          <button type="button" className="vztira" title="Tirar este efeito do vídeo (Delete)" onClick={() => tirarSom(atual.id)}>
            <Traco d={LIXEIRA} />
            Tirar
          </button>
        </div>
      </div>
    </>
  )
}
