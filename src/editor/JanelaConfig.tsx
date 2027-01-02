// Configurações do editor (no pé da lateral): a aparência, como a linha do tempo se comporta, a marca da pessoa, os atalhos e o espaço usado.
// Tudo vale na hora e fica neste navegador.
import { NOMES_COR } from '../core/kits'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { alturaPadrao } from './AlcasLinha'
import { aoCancelar } from './aoCancelar'
import { tocarFim } from './avisoFim'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { coresDaImagem } from './coresLogo'
import { mudarAviso, podeAvisar, useDownloads } from './downloads'
import { tudoIgual } from './DivisorRoteiro'
import { medirEspaco, proteger, type Espaco, type Parte } from './espacoUsado'
import { fmtTamanho } from './formato'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { fecharJanelaLado, useJanelaLado, type AbaConfig } from './janelasLado'
import { MAX_MARCA, mudarMarca, temMarca, useMarca } from './marca'
import { definirModo, modoAtual, trocarCores, type Modo } from './modo'
import { verProjetos } from './MeusProjetos'
import { Escolha } from './PecasMeio'
import { mudarPref, TONS, usePref, type Preferencias, type Tom } from './preferencias'
import { Quadro, Uma } from './SeletorCores'
import './janelaConfig.css'
import './tons.css'

const IC = {
  paleta: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 2-1.8 0-1.3-1-1.5-1-2.6 0-.9.7-1.6 1.7-1.6h2.1a3.7 3.7 0 0 0 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5zM7.7 12v.1M9.5 8v.1M14.3 7.7v.1',
  edicao: 'M5 7h7M16.5 7H19M5 17h2.5M12 17h7M14.25 4.75v4.5M9.75 14.75v4.5',
  marca: 'M12 3.8l2.3 4.9 5.3.7-3.9 3.7 1 5.3-4.7-2.6-4.7 2.6 1-5.3-3.9-3.7 5.3-.7z',
  atalhos: 'M5.5 6.5h13A2.5 2.5 0 0 1 21 9v6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15V9a2.5 2.5 0 0 1 2.5-2.5zM7 10.5v.1M10.3 10.5v.1M13.7 10.5v.1M17 10.5v.1M8.5 14h7',
  espaco: 'M4.5 6.5c0-1.7 3.4-3 7.5-3s7.5 1.3 7.5 3-3.4 3-7.5 3-7.5-1.3-7.5-3zM4.5 6.5v11c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-11M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3',
  ima: 'M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4zM6 8h4M14 8h4',
  aviso: 'M6.5 10a5.5 5.5 0 0 1 11 0c0 5 2 6 2 6h-15s2-1 2-6zM10.2 19.5a2 2 0 0 0 3.6 0',
  som: 'M9 17.5V6.5l10-2v11M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  blocos: 'M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9.5 4.5v15M9.5 12h11',
  leve: 'M13 3.5L5.5 13H11l-1 7.5L18.5 11H13z',
  dica: 'M9.5 18h5M10.5 21h3M12 3a6.5 6.5 0 0 0-3.8 11.8c.7.5 1.1 1.2 1.3 2h5c.2-.8.6-1.5 1.3-2A6.5 6.5 0 0 0 12 3z',
  guia: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 9v6l5-3z',
  imagem: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5',
  mais: 'M12 6v12M6 12h12',
  tira: 'M7 7l10 10M17 7L7 17',
  toca: 'M8.5 6.5v11l9-5.5z',
  escudo: 'M12 3.5l7 2.7v5.3c0 4.4-3 7.5-7 9-4-1.5-7-4.6-7-9V6.2zM8.8 12l2.3 2.3 4.2-4.4',
}
const ABAS: { id: AbaConfig; n: string; d: string; Corpo: () => ReactNode }[] = [
  { id: 'aparencia', n: 'Aparência', d: IC.paleta, Corpo: Aparencia },
  { id: 'edicao', n: 'Edição', d: IC.edicao, Corpo: Edicao },
  { id: 'marca', n: 'Minha marca', d: IC.marca, Corpo: MinhaMarca },
  { id: 'atalhos', n: 'Atalhos', d: IC.atalhos, Corpo: Atalhos },
  { id: 'espaco', n: 'Armazenamento', d: IC.espaco, Corpo: Armazenamento },
]

export function JanelaConfig() {
  const aba = useJanelaLado((s) => s.aba)
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    d.focus()
  }, [])
  const i = ABAS.findIndex((a) => a.id === aba)
  const { Corpo } = ABAS[i]
  return createPortal(
    <dialog ref={ref} tabIndex={-1} className="trfoco rotfoco" aria-label="Configurações" onCancel={aoCancelar(fecharJanelaLado)} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.target === e.currentTarget && fecharJanelaLado()}>
      <div className="trjan rotjan cfjan pr-local">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d={IC.edicao} />
          </span>
          <div>
            <b>Configurações</b>
          </div>
          <BotaoFechar aoClicar={fecharJanelaLado} />
        </header>
        <div className="cfcorpo">
          <div
            className="cfabas"
            role="tablist"
            aria-orientation="vertical"
            aria-label="Configurações"
            style={{ '--i': i } as CSSProperties}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
              if (!d) return
              e.preventDefault()
              const { id } = ABAS[(i + d + ABAS.length) % ABAS.length]
              useJanelaLado.setState({ aba: id })
              document.getElementById('cfaba-' + id)?.focus()
            }}
          >
            {ABAS.map((a) => (
              <button key={a.id} id={'cfaba-' + a.id} type="button" role="tab" aria-selected={a.id === aba} aria-controls="cfpainel" tabIndex={a.id === aba ? 0 : -1} onClick={() => useJanelaLado.setState({ aba: a.id })}>
                <Traco d={a.d} />
                {a.n}
              </button>
            ))}
          </div>
          <section key={aba} id="cfpainel" className={'cfpainel cf-' + aba} role="tabpanel" aria-labelledby={'cfaba-' + aba}>
            <Corpo />
          </section>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}

// ---------- peças ----------

/** O editor em miniatura, nas cores de um tema. */
const Mini = ({ tom, modo }: { tom: Tom; modo?: 'light' | 'dark' }) => (
  <span className={'cfmini cftom' + (modo ? ' m-' + modo : '')} data-tom={tom} aria-hidden="true">
    <i className="cl" />
    <i className="cv" />
    <i className="cr" />
    <i className="ct" />
  </span>
)

/** Uma linha: o ícone, o nome, para que serve e o que fazer. Com `mudar`, a linha toda é o interruptor. */
export function Linha({ d, n, nota, on, mudar, children }: { d: string; n: string; nota: string; on?: boolean; mudar?: (on: boolean) => void; children?: ReactNode }) {
  const dentro = (
    <>
      <i className="cfic" aria-hidden="true">
        <Traco d={d} />
      </i>
      <span>
        <b>{n}</b>
        <small>{nota}</small>
      </span>
    </>
  )
  return (
    <div className={'cflinha' + (on ? ' on' : '')}>
      {mudar ? (
        <button type="button" role="switch" aria-checked={!!on} onClick={() => mudar(!on)}>
          {dentro}
          <i className="vzchave" aria-hidden="true" />
        </button>
      ) : (
        <div>{dentro}</div>
      )}
      {children}
    </div>
  )
}

// ---------- aparência ----------

const MODOS: [Modo, string][] = [
  ['dark', 'Escuro'],
  ['light', 'Claro'],
  ['auto', 'Automático'],
]
const GUIAS: { id: Preferencias['guia']; n: string }[] = [
  { id: 'sem', n: 'Só a ação' },
  { id: 'zivo', n: 'Com o Zivo' },
]
function Aparencia() {
  const { tom, leve, dicas, guia } = usePref()
  const [modo, setModo] = useState(modoAtual)
  return (
    <>
      <div className="cfmodos" role="radiogroup" aria-label="Modo">
        {MODOS.map(([m, n]) => (
          <button key={m} type="button" role="radio" aria-checked={m === modo} title={m === 'auto' ? 'Claro ou escuro, como o seu computador estiver' : undefined} onClick={() => trocarCores(() => (definirModo(m), setModo(m)))}>
            <span className="cfdupla">
              <Mini tom={tom} modo={m === 'light' ? 'light' : 'dark'} />
              {m === 'auto' && <Mini tom={tom} modo="light" />}
            </span>
            <b>{n}</b>
          </button>
        ))}
      </div>
      <h3 className="cftit">Tema de cores</h3>
      <div className="cftons" role="radiogroup" aria-label="Tema de cores">
        {(Object.keys(TONS) as Tom[]).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={t === tom} onClick={() => trocarCores(() => mudarPref({ tom: t }))}>
            <Mini tom={t} />
            <b>{TONS[t]}</b>
          </button>
        ))}
      </div>
      <Linha d={IC.leve} n="Editor mais leve" nota="Sem desfoque nem animações nas telas. Bom para um computador mais lento." on={leve} mudar={(leve) => mudarPref({ leve })} />
      <Linha d={IC.dica} n="Dicas ao passar o mouse" nota="Passe o mouse numa etapa ou num botão para ver o que ele faz." on={dicas} mudar={(dicas) => mudarPref({ dicas })} />
      <Linha d={IC.guia} n="Animações das explicações" nota={guia === 'sem' ? 'Mostram só o que cada botão faz.' : 'O Zivo, o mascote, mostra e fala o que cada botão faz.'}>
        <div className="cfguia">
          <Escolha opcoes={GUIAS} atual={guia} escolher={(guia) => mudarPref({ guia })} rotulo="Animações das explicações" />
        </div>
      </Linha>
    </>
  )
}

// ---------- edição ----------

function Edicao() {
  const { ima, som } = usePref()
  const avisar = useDownloads((s) => s.avisar)
  const [voltou, setVoltou] = useState(false)
  return (
    <div className="cflista">
      <Linha d={IC.ima} n="Ímã na linha do tempo" nota="Mídias, motions, sons e a agulha grudam nas bordas quando passam perto." on={ima} mudar={(ima) => mudarPref({ ima })} />
      <Linha
        d={IC.aviso}
        n="Avisar quando terminar"
        nota={podeAvisar() ? 'Um aviso do sistema quando a Zivo IA ou a exportação acaba e você está em outra janela.' : 'Os avisos deste site estão bloqueados no navegador. Libere no cadeado, ao lado do endereço.'}
        on={avisar}
        mudar={(on) => void mudarAviso(on)}
      />
      <Linha
        d={IC.som}
        n="Som ao terminar"
        nota="Dois toques suaves quando um trabalho demorado acaba."
        on={som}
        mudar={(som) => {
          mudarPref({ som })
          if (som) tocarFim()
        }}
      />
      <Linha d={IC.blocos} n="Tamanho dos blocos" nota="A prévia, a coluna do meio, o roteiro e a linha do tempo voltam ao tamanho de sempre.">
        <button
          type="button"
          className="mebt"
          onClick={() => {
            tudoIgual()
            alturaPadrao()
            setVoltou(true)
          }}
        >
          {voltou ? 'Pronto' : 'Restaurar'}
        </button>
      </Linha>
    </div>
  )
}

// ---------- minha marca ----------

/** Onde as cores da marca já vêm prontas. */
const ONDE: [IdVidro, string][] = [
  ['abertura', 'Aberturas'],
  ['legendas', 'Legendas'],
  ['motions', 'Motions'],
  ['tudo', 'Edição com Zivo IA'],
]

function MinhaMarca() {
  const marca = useMarca()
  const { logo, cores } = marca
  const [qual, setQual] = useState(0)
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  const [solta, setSolta] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const i = Math.min(qual, cores.length - 1)
  const ler = async (f?: File) => {
    if (!f) return
    setLendo(true)
    setErro('')
    try {
      const x = await coresDaImagem(f)
      mudarMarca({ logo: x.foto, cores: x.cores.slice(0, MAX_MARCA) })
      setQual(0)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setLendo(false)
    }
  }
  // Ctrl+V com uma imagem copiada
  const colar = useRef(ler)
  useEffect(() => {
    colar.current = ler
  })
  useEffect(() => {
    const ouvir = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      if (f) (e.preventDefault(), void colar.current(f))
    }
    document.addEventListener('paste', ouvir)
    return () => document.removeEventListener('paste', ouvir)
  }, [])
  const arrasta = (on: boolean) => (e: DragEvent) => {
    if (![...e.dataTransfer.types].includes('Files')) return
    e.preventDefault()
    setSolta(on)
  }
  const por = (c: string, k = i) => mudarMarca({ cores: cores.map((x, j) => (j === k ? c.toLowerCase() : x)) })
  return (
    <div className="cfmarca">
      <div
        className={'cflogo' + (logo ? ' tem' : '') + (solta ? ' solta' : '') + (lendo ? ' lendo' : '')}
        onDragOver={arrasta(true)}
        onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setSolta(false)}
        onDrop={(e) => {
          arrasta(false)(e)
          void ler(e.dataTransfer.files[0])
        }}
      >
        <button type="button" onClick={() => arquivo.current?.click()} title={logo ? 'Trocar o logo' : 'Escolher o logo no computador'}>
          <i aria-hidden="true">{logo ? <img src={logo} alt="" draggable={false} /> : <Traco d={IC.imagem} />}</i>
          <b>{lendo ? 'Lendo as cores…' : logo ? 'Trocar o logo' : 'Coloque o seu logo'}</b>
          <small className={erro ? 'erro' : ''} role={erro ? 'alert' : undefined}>
            {erro || (logo ? 'As cores ao lado saíram dele' : 'Arraste, cole ou clique. As cores saem dele.')}
          </small>
        </button>
        {temMarca(marca) && (
          <button type="button" className="vzlink" onClick={() => (mudarMarca({ logo: '', cores: [] }), setErro(''))}>
            Tirar a marca
          </button>
        )}
        <input
          ref={arquivo}
          type="file"
          accept="image/*,.svg,.psd,.ai,.pdf"
          hidden
          onChange={(e) => {
            void ler(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      <div className="cfcores">
        <div className="cfamostras" role="group" aria-label="Cores da marca">
          {cores.map((c, k) => (
            <button key={k} type="button" style={{ '--c': c } as CSSProperties} aria-pressed={k === i} aria-label={'Mudar a cor ' + c.toUpperCase()} title={c.toUpperCase()} onClick={() => setQual(k)} />
          ))}
          {cores.length < MAX_MARCA && (
            <button
              type="button"
              className="mais"
              aria-label="Outra cor"
              title="Outra cor"
              onClick={() => {
                mudarMarca({ cores: [...cores, cores.length ? '#ffffff' : '#7b5ce8'] })
                setQual(cores.length)
              }}
            >
              <Traco d={IC.mais} />
            </button>
          )}
        </div>
        {cores[i] ? (
          <div className="cfuma">
            <div>
              <Uma nome={NOMES_COR[i] ?? 'Cor ' + (i + 1)} cor={cores[i]} on abrir={() => undefined} mudar={por} />
              <button type="button" className="mebt tira" aria-label="Tirar esta cor" title="Tirar esta cor" onClick={() => mudarMarca({ cores: cores.filter((_, k) => k !== i) })}>
                <Traco d={IC.tira} />
              </button>
            </div>
            <Quadro key={i} cor={cores[i]} mudar={por} />
          </div>
        ) : (
          <div className="cfonde">
            <p>As cores da marca já aparecem prontas em:</p>
            <ul>
              {ONDE.map(([k, n]) => (
                <li key={k}>
                  <i aria-hidden="true">
                    <IconeVidro k={k} />
                  </i>
                  {n}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- atalhos ----------

const CTRL = /mac|iphone|ipad/i.test(typeof navigator === 'undefined' ? '' : navigator.platform) ? '⌘' : 'Ctrl'
const RODA = 'roda do mouse'
/** As teclas de cada um: juntas numa lista são apertadas ao mesmo tempo; "|" separa duas opções. */
const ATALHOS: [string, [string[], string][]][] = [
  [
    'Tocar',
    [
      [['Espaço'], 'Tocar ou pausar'],
      [['Shift', 'Espaço'], 'Tocar do começo'],
      [['<|>'], 'Reprodução mais devagar ou mais rápida'],
      [['←|→'], 'Um quadro, com a linha do tempo clicada'],
      [['Shift', '←|→'], 'Cinco segundos'],
      [['Home|End'], 'Começo ou fim do vídeo'],
    ],
  ],
  [
    'Linha do tempo',
    [
      [['−|='], 'Diminuir ou aumentar o zoom'],
      [[CTRL, RODA], 'Zoom no ponto do mouse'],
      [[RODA], 'Andar com a agulha'],
      [['Shift', RODA], 'Rolar para os lados'],
      [[CTRL, 'clique'], 'Escolher várias mídias'],
      [['botão direito'], 'Abrir o menu do que está embaixo'],
    ],
  ],
  [
    'Editar',
    [
      [[CTRL, 'Z'], 'Desfazer'],
      [[CTRL, 'Shift', 'Z'], 'Refazer'],
      [[CTRL, 'F'], 'Pesquisar uma palavra no roteiro'],
      [['Delete'], 'Tirar o que está escolhido'],
      [['Esc'], 'Soltar a escolha ou fechar'],
      [['dois cliques'], 'No vídeo: ajustar o enquadramento'],
      [[CTRL, 'A'], 'Em Minhas mídias: escolher todas'],
    ],
  ],
]
function Atalhos() {
  return (
    <div className="cfatalhos">
      {ATALHOS.map(([n, lista]) => (
        <section key={n}>
          <h3 className="cftit">{n}</h3>
          <dl>
            {lista.map(([teclas, diz]) => (
              <div key={diz}>
                <dt>
                  {teclas.flatMap((t, k) => t.split('|').map((x) => <kbd key={k + x}>{x}</kbd>))}
                </dt>
                <dd>{diz}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}

// ---------- armazenamento ----------

const quantos: Record<Parte['id'], (n: number) => string> = {
  projetos: (n) => (n === 1 ? '1 projeto' : n + ' projetos'),
  midias: (n) => (n === 1 ? '1 arquivo' : n + ' arquivos'),
  sons: (n) => (n === 1 ? '1 som' : n + ' sons'),
  outros: () => 'Vídeos em preparo e arquivos do próprio editor',
}
/** (o fmtTamanho não mostra menos de 1 MB) */
const tam = (b: number) => (b < 1e5 ? '0 MB' : fmtTamanho(b))
function Armazenamento() {
  const [e, setE] = useState<Espaco | null>(null)
  const [recusou, setRecusou] = useState(false)
  useEffect(() => {
    let vale = true
    void medirEspaco().then((x) => vale && setE(x))
    return () => void (vale = false)
  }, [])
  const total = Math.max(1, e?.total ?? 1)
  return (
    <>
      <div className="cfuso">
        <p>
          <b>{e ? tam(e.total) : '…'}</b>
          <span>{e && e.cota ? 'usados neste computador, de até ' + fmtTamanho(e.cota) : 'usados neste computador'}</span>
        </p>
        <div className="cfbarra" aria-hidden="true">
          {e?.partes.map((p) => (
            <i key={p.id} className={'u-' + p.id} style={{ flexGrow: p.bytes / total }} />
          ))}
        </div>
        <ul>
          {(e?.partes ?? []).map((p) => (
            <li key={p.id} className={'u-' + p.id}>
              <span>
                <b>{p.n}</b>
                <small>{quantos[p.id](p.qt)}</small>
              </span>
              <output>{tam(p.bytes)}</output>
            </li>
          ))}
        </ul>
      </div>
      <Linha
        d={IC.escudo}
        n={e?.protegido ? 'Os seus projetos estão protegidos' : 'Proteger os meus projetos'}
        nota={
          e?.protegido
            ? 'O navegador não apaga nada sozinho, nem com o disco cheio.'
            : recusou
              ? 'O navegador não aceitou agora. Ele costuma aceitar depois de alguns dias de uso ou com o site nos favoritos.'
              : 'Pede ao navegador para nunca apagar a edição sozinho, nem com o disco cheio.'
        }
      >
        {e && !e.protegido && (
          <button type="button" className="mebt" onClick={() => void proteger().then((ok) => (setRecusou(!ok), setE({ ...e, protegido: ok })))}>
            Proteger
          </button>
        )}
      </Linha>
      <p className="cfnota">
        A edição fica só neste navegador. Limpar os dados do site apaga tudo.
        <button
          type="button"
          className="vzlink"
          onClick={() => {
            fecharJanelaLado()
            verProjetos()
          }}
        >
          Ver os meus projetos
        </button>
      </p>
    </>
  )
}
