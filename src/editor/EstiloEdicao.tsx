// "Editar o vídeo todo com Zivo IA", a primeira tela: de um lado, a pessoa escolhe a cara do vídeo nas galerias (EscolhasEdicao.tsx); do outro, a
// demonstração mostra como ele vai ficar, ela conta o que quiser e pede o plano. Nada é obrigatório: o que ficar vazio a IA decide.
import { useCallback, useMemo, useRef, useState } from 'react'
import { NAO } from '../core/edicaoIA'
import { BotaoIA, BotaoLocal } from './BotaoIA'
import { Traco } from './ControleVoz'
import { custoDoPlano, escolher, MAX_CONTE, montarPlano, useConversa } from './conversaIA'
import { CustoEstimado } from './CustoEstimado'
import { AbasEscolha, Galeria, useEspia } from './EscolhasEdicao'
import { ABAS, GRAVACAO, nomesDoVisual, tipoVideo, visualDasEscolhas, type AbaEscolha } from './escolhasIA'
import { somar } from './estimativaIA'
import { IconeIA } from './IconeIA'
import { ICONES } from './iconesEdicao'
import { verParte } from './MidiasEdicao'
import { useVertical } from './MiniMotion'
import { OndaClima } from './OndaClima'
import { PreviaEstilo } from './PreviaEstilo'
import { useEditor } from './store'
import { useCoresSeguidas, VideoDeModelo } from './VideosEdicao'
import { useVideoModelo } from './videoModelo'

const abrirAba = (aba: AbaEscolha) => useConversa.setState({ aba })

/** Acabaram as perguntas: o botão do plano chama a atenção. Quem clica nele, e gasta, é a pessoa. */
function mostrarMontar() {
  const b = document.getElementById('chmontar')
  if (!b) return
  b.focus()
  b.classList.remove('chama')
  void b.offsetWidth
  b.classList.add('chama')
}

export function EstiloEdicao() {
  const e = useConversa((s) => s.escolhas)
  const aba = useConversa((s) => s.aba)
  const vez = ABAS.findIndex((a) => a.id === aba)
  const antes = ABAS[vez - 1]
  const depois = ABAS[vez + 1]
  // (um jogo ou a tela de um programa: o vídeo depende das gravações dela)
  const falta = aba === 'estilo' && e.midias !== NAO && !e.minhas?.length && tipoVideo(e.tipo)?.cobre
  const irAsMinhas = () => {
    escolher({ origem: e.origem === 'duas' ? 'duas' : 'minhas' })
    verParte('minhas')
    abrirAba('midias')
  }
  return (
    <>
      <section className="chesq" aria-label="O estilo do vídeo">
        <AbasEscolha e={e} aba={aba} abrir={abrirAba} />
        <Galeria key={aba} aba={aba} e={e} mudar={escolher}>
          {falta && (
            <button type="button" className="mebt cheio esgravar pr-local" onClick={irAsMinhas}>
              <Traco d={ICONES.minhas} />
              Escolher {GRAVACAO[falta]}
            </button>
          )}
          <div className="esnavega">
            {antes && (
              <button type="button" className="mekvolta" aria-label={'Pergunta anterior: ' + antes.n} title={'Pergunta anterior: ' + antes.n} onClick={() => abrirAba(antes.id)}>
                <Traco d="M14.5 6L8.5 12l6 6" />
              </button>
            )}
            {depois && (
              <button type="button" className="esproximo forte" onClick={() => abrirAba(depois.id)}>
                <span>Próxima pergunta:</span> {depois.n}
                <Traco d="M9.5 6.5L15 12l-5.5 5.5" />
              </button>
            )}
            {!depois && (
              <button type="button" className="esproximo forte" title="Mostra onde montar o plano, sem gastar nada" onClick={mostrarMontar}>
                <span>Última pergunta:</span> agora, monte o plano
                <Traco d="M5 12h13M12.5 6.5L18 12l-5.5 5.5" />
              </button>
            )}
          </div>
        </Galeria>
      </section>
      <aside className="chdir" aria-label="Como o vídeo vai ficar">
        <Demonstracao />
        <VideoDeModelo />
        <Conte />
        <Montar />
      </aside>
    </>
  )
}

/** Com o que foi escolhido (ou está com o mouse em cima); o que falta muda a cada volta. */
function Demonstracao() {
  const e = useConversa((s) => s.escolhas)
  const espia = useEspia((s) => s.x)
  const pe = useVertical()
  const doModelo = useCoresSeguidas()
  const [volta, setVolta] = useState(0)
  const visual = useMemo(() => visualDasEscolhas({ ...e, ...espia }, pe, volta, doModelo), [e, espia, pe, volta, doModelo])
  const outro = useCallback(() => setVolta((v) => v + 1), [])
  return (
    <>
      <p className="estitulo">
        Como o vídeo vai ficar
        <small>Passe o mouse nas opções para comparar</small>
      </p>
      <PreviaEstilo visual={visual} aoRepetir={outro} />
      <p className="esnomes">
        {visual.clima && (
          <span className="toca">
            <OndaClima clima={visual.clima} n={4} />
          </span>
        )}
        <span>{nomesDoVisual(visual)}</span>
      </p>
    </>
  )
}

/** O começo de uma frase, para quem não sabe o que contar. */
const COMECOS: [string, string][] = [
  ['Para quem é', 'O vídeo é para '],
  ['Não pode faltar', 'Não pode faltar '],
  ['Chamada final', 'No fim, peça para '],
  ['Evitar', 'Evite '],
]
function Conte() {
  const texto = useConversa((s) => s.rascunho)
  const ref = useRef<HTMLTextAreaElement>(null)
  const por = (x: string) => {
    const antes = texto.trimEnd()
    useConversa.setState({ rascunho: ((antes ? antes + (/[.!?…]$/.test(antes) ? ' ' : '. ') : '') + x).slice(0, MAX_CONTE) })
    requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
      el.scrollTop = el.scrollHeight
    })
  }
  return (
    <label className="esconte">
      <textarea
        ref={ref}
        id="chtexto"
        maxLength={MAX_CONTE}
        aria-label="Conte mais sobre o vídeo (opcional)"
        placeholder="Quer contar mais? Para quem é, onde vai ser publicado, o que não pode faltar… (opcional)"
        value={texto}
        onChange={(ev) => useConversa.setState({ rascunho: ev.target.value })}
        onKeyDown={(ev) => {
          if (ev.key !== 'Enter' || !(ev.ctrlKey || ev.metaKey)) return
          ev.preventDefault()
          document.getElementById('chmontar')?.click()
        }}
      />
      <span>
        {COMECOS.map(([n, x]) => (
          <button key={n} type="button" onClick={(ev) => (ev.preventDefault(), por(x))}>
            {n}
          </button>
        ))}
      </span>
    </label>
  )
}

/** "Montar o plano" e quanto ele custa. falta = o que ainda não foi escolhido: clicar nele mostra onde (apontar). */
export function Montar({ falta = '', apontar }: { falta?: string; apontar?: () => void }) {
  const lido = useEditor((s) => s.proc?.estados[0] === 'ok')
  const pct = useEditor((s) => s.proc?.pct[0] ?? 0)
  const pronto = useEditor((s) => s.pronto)
  const { arq, lendo, pct: pctModelo } = useVideoModelo()
  const { escolhas, segue, rascunho, msgs } = useConversa()
  // (a conta relê o vídeo: não a cada letra)
  const letras = Math.ceil(rascunho.length / 80)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const custo = useMemo(() => (falta ? 0 : custoDoPlano().usd), [falta, letras, escolhas, segue, arq, pronto, lido])
  const espera = !lido ? { txt: 'Lendo o vídeo…', pct: pct / 100 } : lendo ? { txt: 'Vendo o modelo…', pct: pctModelo } : null
  const nome = msgs.length ? 'Refazer o plano' : 'Montar o plano'
  if (falta)
    return (
      <footer className="vzacao">
        <button type="button" className="vzgrad falta" aria-disabled="true" aria-describedby="chfalta" onClick={apontar}>
          <IconeIA />
          <span>{nome}</span>
        </button>
        <small id="chfalta" className="aviso">
          {falta}
        </small>
      </footer>
    )
  return (
    <footer className="vzacao">
      {espera ? (
        <BotaoLocal d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" pct={espera.pct} aoClicar={() => {}}>
          {espera.txt} {Math.round(espera.pct * 100)}%
        </BotaoLocal>
      ) : (
        <BotaoIA id="chmontar" pct={null} aoClicar={() => void montarPlano()}>
          {nome}
        </BotaoIA>
      )}
      <CustoEstimado est={somar({ nome: 'O plano da edição', usd: custo })} rotulo="Custo do plano" />
      <small>Você confere tudo antes de a Zivo IA editar.</small>
    </footer>
  )
}
