// "Corrigir palavra", no "Melhorar com IA" do Tratamento de áudio: o usuário digita a palavra que saiu errada, vê no roteiro
// todas as vezes em que ela aparece e vai de uma para a outra; ao lado, escreve a certa, e a IA regrava com a voz dele
// (palavraIA.ts). A procura é daqui e não custa. O resultado vem em cartões: como era e cada versão; clicar escolhe e toca.
import { useEffect, useMemo, useRef, useState } from 'react'
import { correcaoDe } from '../core/regravar'
import type { Fala } from '../core/tipos'
import { abrirProcura, achadoAtual, fecharProcura, partirDaAgulha, passar, passarDe, procurar, useAchar } from './acharPalavra'
import { BotaoIA } from './BotaoIA'
import { CenaIA } from './CenaIA'
import { Traco } from './ControleVoz'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { barra } from './desenhosVoz'
import { estimarPalavra, somar } from './estimativaIA'
import { agoraEm, alvoDe, foiJunto, autorizar, escolherVersao, lugarDe, regravar, useAutorizo, usePalavraIA, VERSOES } from './palavraIA'
import { espacoToca } from './painelVoz'
import { correcao, type Correcao } from './remendos'
import { useEditor } from './store'

const MAX = 60

/** A altura de cada barra do desenho do som (0 a 1 em relação ao pico dado). */
function barrasDe(x: Float32Array, n: number, pico: number): number[] {
  return Array.from({ length: n }, (_, k) => {
    let m = 0
    for (let i = Math.floor((k * x.length) / n); i < ((k + 1) * x.length) / n; i++) m = Math.max(m, Math.abs(x[i]))
    return Math.max(0.07, Math.pow(m / pico, 0.75))
  })
}
const BARRAS = 15
const pico = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-3)

/** O resultado: a frase com a palavra e um cartão para cada som. */
function Resultado({ c }: { c: Correcao }) {
  const items = useEditor((s) => s.items)
  const achados = useAchar((s) => s.achados)
  // as outras vezes em que a palavra procurada aparece (esta pode estar entre elas: em "Como era" ela volta)
  const ela = agoraEm(c, items)?.ws ?? []
  const fim = ela[ela.length - 1]?.e ?? 0
  const restam = achados.filter((x) => !ela.length || x.t < ela[0].s - 1e-3 || x.t > fim).length
  const ouvindo = usePalavraIA((s) => s.ouvindo)
  const la = lugarDe(c.id, items)
  const v = la?.versao ?? -1
  const sons = useMemo(() => {
    const a = c.versoes[0]
    // (o som da gravação no mesmo lugar: a referência começa um pouco antes)
    const de = Math.round((a.s - a.refS) * 48000)
    const xs = [a.ref.subarray(de, de + a.som[48000].x.length), ...c.versoes.map((y) => y.som[48000].x)]
    const p = Math.max(...xs.map(pico))
    return xs.map((x) => barrasDe(x, BARRAS, p))
  }, [c])
  // um pouco da frase em volta
  const ws = (la?.fala.words ?? []).filter((w) => !w.cut)
  const k0 = ws.findIndex((w) => w.nova && correcaoDe(w) === c.id)
  const k1 = ws.findLastIndex((w) => w.nova && correcaoDe(w) === c.id)
  const era = c.antes.slice(c.de, c.ate + 1).map((w) => w.t).join(' ')
  /** As vizinhas; as que entraram junto no som novo ficam sublinhadas. */
  const volta = (de: number, ate: number) => ws.slice(de, ate).flatMap((w) => [foiJunto(c, v, w) ? <u key={w.s} title="Regravada junto, para a emenda não aparecer">{w.t}</u> : w.t, ' '])
  return (
    <div className="vzfeito" role="status">
      <p className="vzfrase">
        {k0 >= 0 ? (
          <>
            {k0 > 5 && '… '}
            {volta(Math.max(0, k0 - 5), k0)}
            <s>{era}</s> <b>{ws.slice(k0, k1 + 1).map((w) => w.t).join(' ')}</b>
            {[' ', ...volta(k1 + 1, k1 + 5)]}
            {ws.length > k1 + 5 && '…'}
          </>
        ) : (
          <>
            <em>{era}</em> como na gravação
          </>
        )}
      </p>
      <div className="vzcartoes vzversoes" role="group" aria-label="Qual som fica no vídeo">
        {sons.map((hs, i) => (
          <button key={i} type="button" className={(i ? '' : 'era') + (ouvindo && i - 1 === v ? ' toca' : '')} aria-pressed={i - 1 === v} onClick={() => escolherVersao(c.id, i - 1)}>
            <svg viewBox="0 0 90 34" preserveAspectRatio="none" aria-hidden="true">
              <path d={hs.map((h, k) => barra(3 + k * 6, h * 15, 17)).join('')} />
            </svg>
            <span>
              <i aria-hidden="true" />
              {i ? 'Versão ' + i : 'Como era'}
            </span>
          </button>
        ))}
      </div>
      {v >= 0 && c.versoes[v].estica < 0.78 && <p className="vznota">Ela é bem mais comprida que a antiga e foi um pouco acelerada para caber.</p>}
      <button
        type="button"
        className="vzoutra"
        onClick={() => {
          if (restam) return passarDe(fim)
          useAchar.setState({ certa: '' })
          procurar('')
          document.querySelector<HTMLInputElement>('.vzcampo input')?.focus()
        }}
      >
        {restam ? 'Corrigir a próxima (' + restam + ')' : 'Corrigir outra palavra'}
        <Traco d="M9.5 6l6 6-6 6" />
      </button>
    </div>
  )
}

export function CorrigirPalavra() {
  const { errada, certa, achados, n } = useAchar()
  const { fase, pct, erro, feita } = usePalavraIA()
  const items = useEditor((s) => s.items)
  const { ok } = useAutorizo()
  // (a confirmação aparece só na primeira vez; marcada, continua à vista até o pedido sair)
  const [pedeOk, setPedeOk] = useState(!ok)
  const admin = useEhAdmin()
  const campo = useRef<HTMLInputElement>(null)
  const confirma = useRef<HTMLLabelElement>(null)
  useEffect(() => {
    abrirProcura()
    campo.current?.focus({ preventScroll: true })
    return fecharProcura
  }, [])
  const total = achados.length
  const gravando = fase === 'gravando'
  const x = achadoAtual({ ...useAchar.getState(), aberto: true, achados, n })
  // a que acabou de ficar pronta ou, procurando por uma palavra já corrigida, a correção dela
  const achada = x && (items[x.i] as Fala).words?.slice(x.de, x.ate + 1).find((w) => w.nova)
  const c = correcao(feita || (certa.trim() ? '' : correcaoDe(achada ?? {})))
  // (na primeira letra ainda é cedo para dizer que não achou; a palavra que acabou de mudar não está mais lá)
  const nada = !total && !feita && errada.trim().length > 1
  const alvo = useMemo(() => alvoDe(x, certa, { items, fontes: useEditor.getState().fontes }), [x, certa, items])
  const custo = admin && alvo ? somar({ nome: 'Fala regravada pela IA (ElevenLabs, ' + VERSOES + ' versões)', usd: estimarPalavra(alvo.frase.texto.length, VERSOES) }) : null
  const mandar = () => {
    if (ok) {
      setPedeOk(false)
      return void regravar(x, certa)
    }
    // falta a confirmação: ela se mexe para ser vista
    confirma.current?.querySelector('input')?.focus()
    confirma.current?.animate({ transform: ['none', 'translateX(-6px)', 'translateX(5px)', 'translateX(-3px)', 'none'], color: ['var(--ink)', 'var(--ink)'] }, { duration: 420, easing: 'ease-out' })
  }
  return (
    <>
      <div className="vzcorrige">
        <div className={'vzcampo' + (nada ? ' nada' : '')} role="search">
          <Traco d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3L20 20" />
          <input
            ref={campo}
            type="search"
            value={errada}
            maxLength={MAX}
            disabled={gravando}
            spellCheck={false}
            autoComplete="off"
            placeholder="Palavra errada"
            aria-label="Palavra que saiu errada: procura no roteiro"
            onFocus={partirDaAgulha}
            onChange={(e) => procurar(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              const d = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : 0
              if (d) {
                e.preventDefault()
                passar(d)
              } else if (e.key === 'Escape') procurar('')
              else espacoToca(e)
            }}
          />
          <output aria-live="polite">{nada ? 'não está no roteiro' : total && !c ? n + 1 + ' de ' + total : ''}</output>
          {total > 0 && !c && !gravando && (
            <>
              <button type="button" aria-label="Vez anterior" title="Vez anterior (Shift + Enter)" onClick={() => passar(-1)}>
                <Traco d="M6 14.5L12 8.5l6 6" />
              </button>
              <button type="button" aria-label="Próxima vez" title="Próxima vez (Enter)" onClick={() => passar(1)}>
                <Traco d="M6 9.5l6 6 6-6" />
              </button>
            </>
          )}
        </div>
        <Traco d="M5 12h14M13 6l6 6-6 6" />
        <div className="vzcampo">
          <Traco d="M5 12.5l4.5 4.5L19 7.5" />
          <input
            type="text"
            value={certa}
            maxLength={MAX}
            disabled={gravando}
            autoComplete="off"
            placeholder="Palavra certa"
            aria-label="Palavra certa"
            onChange={(e) => useAchar.setState({ certa: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && alvo && !c) mandar()
              else espacoToca(e)
            }}
          />
        </div>
      </div>
      {c ? (
        <Resultado key={c.id} c={c} />
      ) : (
        <>
          <CenaIA k="palavra" indo={gravando} de={errada.trim()} para={certa.trim()} />
          <div className="vzacao">
            {pedeOk && (
              <label className="vzautorizo" ref={confirma}>
                <input type="checkbox" checked={ok} onChange={(e) => autorizar(e.target.checked)} />
                <span>
                  A voz é minha ou tenho autorização. Um trecho dela vai para a ElevenLabs, só durante o pedido.
                </span>
              </label>
            )}
            <BotaoIA pct={gravando ? pct : null} off={!alvo} aoClicar={mandar}>
              {gravando ? 'Regravando… ' + Math.round(pct * 100) + '%' : 'Regravar com IA'}
            </BotaoIA>
            {fase === 'erro' ? <p className="vzerro" role="alert" title={erro}>{erro}</p> : <CustoEstimado est={custo} />}
          </div>
        </>
      )}
    </>
  )
}
