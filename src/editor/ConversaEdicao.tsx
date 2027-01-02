// "Editar o vídeo todo com Zivo IA": a conversa ao lado do plano. O que vai e volta da IA é com o conversaIA.ts.
import { useEffect, useMemo, useRef } from 'react'
import { Traco } from './ControleVoz'
import { custoDaResposta, mandar, perguntar, perguntasAbertas, textoDoEnvio, usarPlanoPadrao, useConversa, type Pergunta, type Recado } from './conversaIA'
import { FaltaCredito, Moedas, Preco } from './Creditos'
import { useEdicao } from './editarTudo'
import { somar } from './estimativaIA'
import { useCaixa } from './gastoEdicao'
import { IconeIA } from './IconeIA'
import { IconeVidro } from './IconesVidro'
import { useMoeda } from './moeda'
import { ListaPassos } from './PainelEdicao'
import { useEditor } from './store'
import { useVideoModelo } from './videoModelo'

const IC_MANDAR = 'M12 19V5.5M6 11.3l6-6 6 6'
const ID_TEXTO = 'chtexto'

export const Conversa = () => (
  <>
    <Falas />
    <Escrever />
  </>
)

function Falas() {
  const { msgs, pensando, pct, erro, plano } = useConversa()
  const fim = useRef<HTMLDivElement>(null)
  // o que chegou por último, à vista
  useEffect(() => {
    const el = fim.current?.parentElement
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [msgs.length, pensando, erro])
  return (
    <div className="chfalas" role="log" aria-label="Conversa">
      {msgs.map((m, i) => (
        <Fala key={m.id} m={m} ultima={i === msgs.length - 1 && !pensando} />
      ))}
      {pensando && <Pensando pct={pct} />}
      {erro && <Erro txt={erro} semPlano={!plano} />}
      <div ref={fim} />
    </div>
  )
}
function Fala({ m, ultima }: { m: Recado; ultima: boolean }) {
  const moeda = useMoeda()
  if (m.de === 'pessoa')
    return (
      <article className="chfala eu">
        {!!m.marcas?.length && (
          <ul className="esmarcas" aria-label="O que você escolheu">
            {m.marcas.map((x) => (
              <li key={x.txt}>
                <IconeVidro k={x.k} />
                <span>{x.txt}</span>
              </li>
            ))}
          </ul>
        )}
        {m.texto && <p>{m.texto}</p>}
      </article>
    )
  return (
    <article className="chfala">
      <span className="chav" aria-hidden="true">
        <IconeIA />
      </span>
      <div>
        {m.passos ? (
          <div className="chfim">
            <header>
              <b>{m.titulo}</b>
              {!!m.gasto && (
                <small>
                  IA até aqui: <Moedas n={moeda.creditos(m.gasto)} />
                </small>
              )}
            </header>
            <p>{m.texto}</p>
            <ListaPassos passos={m.passos} />
          </div>
        ) : (
          <p>{m.texto}</p>
        )}
        {ultima && !!m.perguntas?.length && <Perguntas lista={m.perguntas} />}
      </div>
    </article>
  )
}
function Perguntas({ lista }: { lista: Pergunta[] }) {
  const respostas = useConversa((s) => s.respostas)
  const marcar = (i: number, o: string) => useConversa.setState({ respostas: lista.map((_, k) => (k === i ? (respostas[k] === o ? '' : o) : (respostas[k] ?? ''))) })
  return (
    <div className="chpergs">
      {lista.map((q, i) => (
        <div key={i} role="group" aria-label={q.texto}>
          <b>{q.texto}</b>
          <div>
            {q.opcoes.map((o) => (
              <button key={o} type="button" aria-pressed={respostas[i] === o} onClick={() => marcar(i, o)}>
                {o}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
function Pensando({ pct }: { pct: number }) {
  const temModelo = useVideoModelo((s) => !!s.arq)
  const txt = pct < 0.35 ? (temModelo ? 'Vendo o modelo e lendo o seu pedido…' : 'Lendo o seu pedido…') : pct < 0.75 ? 'Escolhendo o melhor para cada etapa…' : 'Fechando o plano…'
  return (
    <article className="chfala" role="status">
      <span className="chav" aria-hidden="true">
        <IconeIA />
      </span>
      <div className="chpensa anelvivo">
        <i className="chenche" style={{ width: pct * 100 + '%' }} aria-hidden="true" />
        <span>{txt}</span>
        <b>{Math.round(pct * 100)}%</b>
      </div>
    </article>
  )
}
function Erro({ txt, semPlano }: { txt: string; semPlano: boolean }) {
  const { admin, saldo } = useMoeda()
  const est = somar({ nome: 'Resposta da IA', usd: custoDaResposta().usd })
  return (
    <div className="cherro" role="alert">
      <p>{txt}</p>
      <div>
        <div className="vzacao">
          <button type="button" className="mebt" onClick={() => void perguntar()}>
            <IconeIA />
            Tentar de novo
            <Preco est={est} />
          </button>
          <FaltaCredito est={est} />
        </div>
        {/* (sem crédito nenhum, nem a transcrição dele sai) */}
        {semPlano && (admin || saldo > 0) && (
          <button type="button" className="mebt" onClick={usarPlanoPadrao}>
            Usar o plano padrão, sem a Zivo IA
          </button>
        )}
      </div>
    </div>
  )
}

/** Pedidos comuns: um clique escreve, e a pessoa muda o texto antes de enviar. */
const PEDIDOS: Record<'plano' | 'feito', [string, string][]> = {
  plano: [
    ['Mais dinâmico', 'Deixe o vídeo mais dinâmico.'],
    ['Mais elegante', 'Deixe o vídeo mais elegante, com menos efeitos.'],
    ['Gastar menos', 'Monte um plano mais em conta.'],
  ],
  feito: [
    ['Outra música', 'Troque a música por uma com outro clima.'],
    ['Menos imagens', 'Use menos imagens.'],
    ['Legendas maiores', 'Deixe as legendas maiores.'],
  ],
}
function escrever(rascunho: string) {
  useConversa.setState({ rascunho })
  document.getElementById(ID_TEXTO)?.focus()
}

function Escrever() {
  const { rascunho, respostas, msgs, pensando, erro, plano } = useConversa()
  const lido = useEditor((s) => s.proc?.estados[0] === 'ok')
  const pronto = useEditor((s) => s.pronto)
  const feito = useEdicao((s) => !!s.feito)
  const gasto = useCaixa((s) => s.gasto)
  const { arq: modelo, lendo } = useVideoModelo()
  const perguntas = perguntasAbertas(msgs)
  const texto = textoDoEnvio(perguntas, respostas, rascunho)
  const pode = !!texto && lido && !lendo && !pensando
  const enviar = () => pode && void mandar(texto)
  // (a conta relê o vídeo: não a cada letra)
  const letras = Math.ceil(texto.length / 80)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const est = useMemo(() => somar({ nome: 'Resposta da IA', usd: custoDaResposta(texto).usd }), [letras, msgs, plano, modelo, pronto, gasto])
  return (
    <div className="chesc">
      {!!plano && !pensando && !erro && !perguntas.length && !rascunho && (
        <div className="espedidos">
          {PEDIDOS[feito ? 'feito' : 'plano'].map(([n, x]) => (
            <button key={n} type="button" onClick={() => escrever(x)}>
              {n}
            </button>
          ))}
        </div>
      )}
      <label className={pensando ? 'parada' : ''}>
        <textarea
          id={ID_TEXTO}
          rows={1}
          maxLength={1800}
          aria-label="Peça uma mudança"
          placeholder={perguntas.length ? 'Responda aqui ou marque acima…' : 'Peça uma mudança…'}
          value={rascunho}
          onChange={(e) => useConversa.setState({ rascunho: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            enviar()
          }}
        />
        <button type="button" className="chmanda" aria-label="Enviar para a Zivo IA" title={lido ? 'Enviar (Enter)' : 'Lendo o vídeo…'} disabled={!pode} onClick={enviar}>
          {!pensando && <Preco est={est} quieto />}
          <Traco d={IC_MANDAR} />
        </button>
      </label>
      {!erro && <FaltaCredito est={est} />}
    </div>
  )
}
