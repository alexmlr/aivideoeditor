// Aba Motion graphics → "Crie o template": a pessoa envia a referência visual dela (artes, fotos, vídeos), dá a direção que quiser e a Zivo IA
// cria templates de motion com aquela cara. As escolhas abrem numa janela (JanelaDirecao.tsx); o que a IA criou, em outra (JanelaCriacoes.tsx),
// onde ela guarda, exclui e pede variações.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { escolhidoEm, PARTES_REF, quantasEscolhas, SECOES_DIR, type SecaoDir } from '../core/direcaoKit'
import { MAX_REFS } from '../core/pedidoKit'
import { ACCEPT_MIDIAS } from '../media/converter'
import { BotaoIA } from './BotaoIA'
import { BotaoContar } from './BotaoSobreVideo'
import { Traco } from './ControleVoz'
import { contarIdeia, coresDasRefs, criarTemplates, custoCriar, enviarRefs, pedirQuantos, temDeOnde, tirarRef, useCriacao, useCriados, verCriado, type Quantos } from './criacaoKit'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { IC_CERTO } from './iconesEdicao'
import { IconeVidro } from './IconesVidro'
import { JanelaCriacoes } from './JanelaCriacoes'
import { aquecerEstilos, JanelaDirecao, type ParteDir } from './JanelaDirecao'
import { CapaKit } from './MiniMotion'
import { useMotion } from './motionEstado'
import { Escolha, Passo } from './PecasMeio'
import './criarTemplate.css'

const IC_MAIS = 'M12 5.5v13M5.5 12h13'
const IC_X = 'M7.5 7.5l9 9M16.5 7.5l-9 9'
const IC_TOCA = 'M9 6.5v11l8.5-5.5z'

/** Os arquivos com a cara do projeto dela: arrastar (em qualquer lugar da aba), colar ou escolher. */
function Referencias({ parado, solta, enviar, abrirRef }: { parado: boolean; solta: boolean; enviar: (fs: Iterable<File>) => void; abrirRef: () => void }) {
  const refs = useCriacao((s) => s.refs)
  const lendo = useCriacao((s) => s.lendo)
  const dir = useCriacao((s) => s.dir)
  const arquivo = useRef<HTMLInputElement>(null)
  const cores = useMemo(() => coresDasRefs(refs), [refs])
  const tem = refs.length + lendo
  const mais = tem < MAX_REFS
  const escolher = () => arquivo.current?.click()
  // Ctrl+V com uma imagem copiada (com uma janela aberta, o que se cola é dela)
  const colar = useRef(enviar)
  useEffect(() => {
    colar.current = enviar
  })
  useEffect(() => {
    const ouvir = (e: ClipboardEvent) => {
      const fs = e.clipboardData?.files
      if (!fs?.length || document.querySelector('dialog[open]')) return
      e.preventDefault()
      colar.current(fs)
    }
    document.addEventListener('paste', ouvir)
    return () => document.removeEventListener('paste', ouvir)
  }, [])
  const copia = dir.copiar.length ? PARTES_REF.filter((p) => dir.copiar.includes(p.id)).map((p) => p.n.toLowerCase()) : null
  return (
    <section className={'ctref' + (solta ? ' solta' : '')} aria-label="A sua referência">
      <Passo n={1} nota={tem > 0 && tem + ' de ' + MAX_REFS}>
        A sua referência
      </Passo>
      {tem ? (
        <div className="ctcheia">
          <div className={'ctfotos' + (tem + (mais ? 1 : 0) > 2 ? ' duas' : '')} style={{ '--n': tem + (mais ? 1 : 0) > 4 ? 3 : 2, '--l': tem + (mais ? 1 : 0) > 2 ? 2 : 1 } as CSSProperties}>
            {refs.map((r) => (
              <figure key={r.id} title={r.nome}>
                <img src={r.capa} alt={r.nome} draggable={false} />
                {r.video && <Traco d={IC_TOCA} />}
                <button type="button" aria-label={'Tirar ' + r.nome} title="Tirar" disabled={parado} onClick={() => tirarRef(r.id)}>
                  <Traco d={IC_X} />
                </button>
              </figure>
            ))}
            {Array.from({ length: lendo }, (_, i) => (
              <figure key={'l' + i} className="lendo" aria-label="Lendo o arquivo" />
            ))}
            {mais && (
              <button type="button" className="ctmais" disabled={parado} title="Enviar mais referências" onClick={escolher}>
                <Traco d={IC_MAIS} />
                <span>Enviar mais</span>
              </button>
            )}
          </div>
          <button type="button" className="ctcopia" disabled={parado} title="O que a IA tira da referência e quão parecido fica" onClick={abrirRef}>
            <span className="ctcores" aria-hidden="true">
              {cores.map((c) => (
                <i key={c} style={{ '--c': c } as CSSProperties} />
              ))}
            </span>
            <span>{copia ? (copia.length > 2 ? copia.length + ' partes' : 'Só ' + copia.join(' e ')) : 'Copia tudo'}</span>
            <Traco d="M9.5 6l6 6-6 6" />
          </button>
        </div>
      ) : (
        <button type="button" className="ctenvia" disabled={parado} onClick={escolher}>
          <IconeVidro k="referencia" />
          <span>
            <b>Envie imagens ou vídeos</b>
            <small>
              Com os elementos gráficos do seu projeto<span>. Arraste, cole ou clique</span>
            </small>
          </span>
        </button>
      )}
      <input
        ref={arquivo}
        type="file"
        accept={ACCEPT_MIDIAS}
        multiple
        hidden
        onChange={(e) => {
          enviar(e.target.files ?? [])
          e.target.value = ''
        }}
      />
    </section>
  )
}

/** As partes da direção e, no fim, a ideia com as palavras dela. */
function Direcao({ parado, abrir }: { parado: boolean; abrir: (s: SecaoDir) => void }) {
  const dir = useCriacao((s) => s.dir)
  const ideia = useCriacao((s) => s.ideia)
  const n = quantasEscolhas(dir) + (ideia.trim() ? 1 : 0)
  return (
    <section aria-label="A direção do template">
      <Passo n={2} nota={n ? (n === 1 ? '1 escolha' : n + ' escolhas') : 'Opcional'}>
        A direção
      </Passo>
      <div className="ctdir" onPointerEnter={aquecerEstilos}>
        {SECOES_DIR.map((s) => {
          const v = escolhidoEm(s.id, dir)
          return (
            <button key={s.id} type="button" className={v ? 'tem' : ''} disabled={parado} title={v ? s.n + ': ' + v : s.n + ': a IA decide'} onClick={() => abrir(s.id)}>
              <i aria-hidden="true">
                <IconeVidro k={s.id} />
                {v && <Traco d={IC_CERTO} />}
              </i>
              <span>
                <b>{s.n}</b>
                <small>{v || 'A IA decide'}</small>
              </span>
            </button>
          )
        })}
        <BotaoContar
          classe="ctideia"
          valor={ideia}
          mudar={contarIdeia}
          nome="A sua ideia"
          nota=""
          ajuda="Conte como você imagina os motions. A IA lê isto junto com a referência e as suas escolhas."
          campo="Como você imagina"
          exemplo="Ex.: motions para um canal de culinária, com cara de caderno de receitas. Quero que os títulos pareçam escritos com giz e que os números sejam bem grandes."
        >
          <i aria-hidden="true">
            <IconeVidro k="textos" />
            {ideia.trim() && <Traco d={IC_CERTO} />}
          </i>
          <span>
            <b>Sua ideia</b>
            <small>{ideia.trim() || 'Escreva aqui'}</small>
          </span>
        </BotaoContar>
      </div>
    </section>
  )
}

const QUANTOS: { id: string; n: string }[] = [1, 2, 3].map((n) => ({ id: String(n), n: String(n) }))
/** Os que a IA já criou, à mão: cada um abre a janela dele. */
function Criacoes() {
  const criados = useCriados()
  if (!criados.length) return null
  return (
    <section className="ctfeitos" aria-label="Suas criações">
      <Passo
        nota={
          <button type="button" className="vzlink" onClick={() => verCriado(criados[0].k.id)}>
            {criados.length > 1 ? 'Ver os ' + criados.length : 'Ver'}
          </button>
        }
      >
        Suas criações
      </Passo>
      <div>
        {criados.slice(0, 8).map(({ k, novo }) => (
          <button key={k.id} type="button" title={k.n + '\n' + k.desc} onClick={() => verCriado(k.id)}>
            <CapaKit kit={k} />
            <b>{k.n}</b>
            {novo && <em>Novo</em>}
          </button>
        ))}
      </div>
    </section>
  )
}

export function CriarTemplate() {
  const s = useCriacao()
  const { ocupado, fazendo, barra } = useMotion()
  const [parte, setParte] = useState<ParteDir | null>(null)
  const [solta, setSolta] = useState(false)
  const { quantos, erro, lendo } = s
  const pode = temDeOnde(s)
  const est = useMemo(() => (pode ? somar(custoCriar(s)) : null), [pode, s])
  const pct = ocupado && fazendo === 'kit' && barra ? barra.pct : null
  const rotulo = pct != null ? 'Criando ' + (quantos > 1 ? 'os templates' : 'o template') + '… ' + Math.round(pct * 100) + '%' : 'Criar ' + (quantos > 1 ? quantos + ' templates' : 'o template') + ' com Zivo IA'
  const enviar = (fs: Iterable<File>) => {
    const xs = [...fs]
    if (xs.length && !ocupado) void enviarRefs(xs)
  }
  const arrasta = (on: boolean) => (e: DragEvent) => {
    if (![...e.dataTransfer.types].includes('Files')) return
    e.preventDefault()
    setSolta(on && !ocupado)
  }
  return (
    <>
      <div
        className="merol mia ct pr-api"
        onDragOver={arrasta(true)}
        onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setSolta(false)}
        onDrop={(e) => {
          arrasta(false)(e)
          enviar(e.dataTransfer.files)
        }}
      >
        <Referencias parado={ocupado} solta={solta} enviar={enviar} abrirRef={() => setParte('referencia')} />
        <Direcao parado={ocupado} abrir={setParte} />
        <div className="ctqtd">
          <span>Quantos criar</span>
          <Escolha rotulo="Quantos templates criar de uma vez" atual={String(quantos)} escolher={(x) => !ocupado && pedirQuantos(+x as Quantos)} opcoes={QUANTOS} />
        </div>
        <Criacoes />
      </div>
      <footer className="miape pr-api">
        <div className="vzacao" title={pode ? 'Vão para a IA imagens pequenas da sua referência (de um vídeo, alguns momentos) e as suas escolhas.' : 'Envie uma referência ou escolha a direção'}>
          {erro && (
            <p className="vzerro" role="alert">
              {erro}
            </p>
          )}
          <BotaoIA pct={pct} off={!pode || ocupado || lendo > 0} aoClicar={() => void criarTemplates()}>
            {rotulo}
          </BotaoIA>
          {pct == null && <CustoEstimado est={est} rotulo="Custo estimado" />}
        </div>
      </footer>
      {parte && <JanelaDirecao abrirEm={parte} fechar={() => setParte(null)} />}
      <JanelaCriacoes />
    </>
  )
}
