// Conexões (no pé da lateral): a pessoa liga a IA que ela já usa ao Zivo e edita conversando com ela. À esquerda, como está a conexão e o que a IA
// pode fazer; à direita, os três passos de cada programa e, depois de ligada, o que pedir e o que já foi feito.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { LetraLogo } from './ColunaEtapas'
import { usarNestaAba } from './conexao'
import { mudarConexao, useConexao, type Fase, type Feito, type Programa } from './conexaoEstado'
import { ajusteMcp, baixarExtensao, comandoCode, comandoTerminal, esperar, linkCursor, linkVscode, PEDIDOS } from './conexoes'
import { Traco } from './ControleVoz'
import { useCopiar } from './copiar'
import { verMudanca } from './ferramentasIA'
import { IconeVidro } from './IconesVidro'
import { Linha } from './JanelaConfig'
import { fecharJanelaLado } from './janelasLado'
import { Escolha } from './PecasMeio'
import './janelaConfig.css'
import './janelaConexoes.css'

const IC = {
  plugue: 'M9 3.5v5M15 3.5v5M6.5 8.5h11v3.2a5.5 5.5 0 0 1-11 0zM12 17.2v3.3',
  balao: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v7a2.5 2.5 0 0 1-2.5 2.5H12l-4.5 3.5V17h-2A2.5 2.5 0 0 1 3 14.5v-7A2.5 2.5 0 0 1 5.5 5zM8 11v.1M12 11v.1M16 11v.1',
  terminal: 'M5.5 4.5h13A2.5 2.5 0 0 1 21 7v10a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17V7a2.5 2.5 0 0 1 2.5-2.5zM7.5 9.5l3 2.5-3 2.5M12.8 15H16',
  seta: 'M5.5 4.5l13.5 6-5.8 2.2L11 18.5z',
  codigo: 'M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.3 5.5l-2.6 13',
  lapis: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM13.8 7.2l3 3',
  olho: 'M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  escudo: 'M12 3.5l7 2.7v5.3c0 4.4-3 7.5-7 9-4-1.5-7-4.6-7-9V6.2zM8.8 12l2.3 2.3 4.2-4.4',
  baixar: 'M12 4.5v10.6M7.8 11.2l4.2 4.2 4.2-4.2M5.5 19.5h13',
  copiar: 'M9 8.5h9a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 19v-9A1.5 1.5 0 0 1 9 8.5zM4.5 15.5V5A1.5 1.5 0 0 1 6 3.5h9.5',
  certo: 'M6 12.5l4 4 8-9',
  fora: 'M14 5h5v5M19 5l-8 8M11 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4',
  falhou: 'M12 7.5v5.5M12 16.5v.1',
}

const PROGRAMAS: { id: Programa; n: string; sub: string; d: string }[] = [
  { id: 'claude', n: 'Claude', sub: 'O mais fácil', d: IC.balao },
  { id: 'code', n: 'Claude Code', sub: 'No terminal', d: IC.terminal },
  { id: 'cursor', n: 'Cursor', sub: 'Editor de código', d: IC.seta },
  { id: 'vscode', n: 'VS Code', sub: 'Editor de código', d: IC.codigo },
  { id: 'outro', n: 'Outro', sub: 'Qualquer com MCP', d: IC.plugue },
]

/** Como está a conexão, em uma frase, e o que a pessoa faz. */
const ESTADO: Record<Fase, { t: string; d: string }> = {
  '': { t: 'Conexão desligada', d: 'Escolha o seu programa ao lado e siga os três passos.' },
  procurando: { t: 'Esperando a sua IA', d: 'Abra o programa em que você instalou o Zivo.' },
  permitir: { t: 'Clique em Permitir', d: 'O navegador está perguntando se o Zivo pode falar com os apps deste computador.' },
  ligada: { t: 'Conectado', d: 'Peça por lá, e o vídeo muda aqui.' },
  outra: { t: 'A conexão está em outra aba', d: 'Só uma aba do Zivo fica ligada por vez.' },
  bloqueada: { t: 'O navegador bloqueou', d: 'Clique no ícone à esquerda do endereço e libere “Apps no dispositivo”.' },
}

export function JanelaConexoes() {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    d.focus()
  }, [])
  const usando = useConexao((s) => s.fase === 'ligada' || s.feitos.length > 0)
  const [vista, setVista] = useState<'conectar' | 'usar' | null>(null)
  const qual = vista ?? (usando ? 'usar' : 'conectar')
  return createPortal(
    <dialog ref={ref} tabIndex={-1} className="trfoco rotfoco" aria-label="Conexões" onCancel={aoCancelar(fecharJanelaLado)} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.target === e.currentTarget && fecharJanelaLado()}>
      <div className="trjan rotjan cfjan cxjan pr-local">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d={IC.plugue} />
          </span>
          <div>
            <b>Conexões</b>
            <span>Edite este vídeo conversando com a IA que você já usa</span>
          </div>
          <BotaoFechar aoClicar={fecharJanelaLado} />
        </header>
        <div className="cxcorpo">
          <Ligacao />
          <div className="cxlado">
            <Escolha
              rotulo="O que ver"
              opcoes={[
                { id: 'conectar', n: 'Conectar' },
                { id: 'usar', n: 'O que pedir' },
              ]}
              atual={qual}
              escolher={setVista}
            />
            {qual === 'conectar' ? <Conectar /> : <Usar />}
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}

// ---------- a conexão e o que ela pode ----------

function Ligacao() {
  const { fase, quem, fazendo, ligada, muda, imagem, programa } = useConexao()
  const { t, d } = ESTADO[ligada ? fase || 'procurando' : '']
  return (
    <div className="cxliga">
      <div className="cxcena" data-fase={fase} data-faz={fazendo || undefined}>
        <div className="cxdois" aria-hidden="true">
          <i>
            <Traco d={PROGRAMAS.find((p) => p.id === programa)!.d} />
          </i>
          <span>
            <em />
            <em />
            <em />
          </span>
          <i className="z">
            <LetraLogo senao={<b>Z</b>} />
          </i>
        </div>
        <div role="status">
          <b>{fase === 'ligada' && quem ? t + ' com ' + quem : t}</b>
          <small>{d}</small>
        </div>
        {!ligada ? (
          <button type="button" className="mebt cheio" onClick={() => mudarConexao({ ligada: true })}>
            Ligar a conexão
          </button>
        ) : fase === 'outra' ? (
          <button type="button" className="mebt cheio" onClick={usarNestaAba}>
            Usar nesta aba
          </button>
        ) : (
          <button type="button" className="vzlink" onClick={() => mudarConexao({ ligada: false })}>
            Desligar
          </button>
        )}
      </div>
      <Linha d={IC.lapis} n="Mudar o projeto" nota="Desligado, a sua IA só olha e responde." on={muda} mudar={(muda) => mudarConexao({ muda })} />
      <Linha d={IC.olho} n="Ver a imagem do vídeo" nota="Só quadros parados, quando ela pedir." on={imagem} mudar={(imagem) => mudarConexao({ imagem })} />
      <p className="cxnota">
        <Traco d={IC.escudo} />
        <span>A sua IA lê o texto das falas. O vídeo não sai do seu computador, e nada aqui gasta créditos do Zivo.</span>
      </p>
    </div>
  )
}

// ---------- os passos ----------

function Copiar({ texto, children, aoCopiar }: { texto: () => string; children: ReactNode; aoCopiar?: () => void }) {
  const [como, copiar] = useCopiar()
  return (
    <button
      type="button"
      className={'mebt cheio' + (como === 'sim' ? ' foi' : '')}
      onClick={() => {
        copiar(texto())
        aoCopiar?.()
      }}
    >
      <Traco d={como === 'sim' ? IC.certo : IC.copiar} />
      <span aria-live="polite">{como === 'sim' ? 'Copiado' : como === 'nao' ? 'Copie à mão' : children}</span>
    </button>
  )
}

/** O botão que baixa a extensão do Claude. */
function Baixar() {
  const [como, setComo] = useState<'' | 'indo' | 'foi'>('')
  const [erro, setErro] = useState('')
  return (
    <>
      <button
        type="button"
        className={'mebt cheio' + (como === 'foi' ? ' foi' : '')}
        disabled={como === 'indo'}
        onClick={async () => {
          setErro('')
          setComo('indo')
          try {
            await baixarExtensao()
            esperar('claude')
            setComo('foi')
          } catch (e) {
            setComo('')
            setErro((e as Error).message)
          }
        }}
      >
        <Traco d={como === 'foi' ? IC.certo : IC.baixar} />
        {como === 'foi' ? 'Baixada' : 'Baixar'}
      </button>
      {erro && (
        <small className="erro" role="alert">
          {erro}
        </small>
      )}
    </>
  )
}

const Abrir = ({ link, para, children }: { link: () => string; para: Programa; children: ReactNode }) => (
  <a className="mebt cheio" href={link()} onClick={() => esperar(para)}>
    <Traco d={IC.fora} />
    {children}
  </a>
)
const PRIMEIRO = 'Veja o meu projeto no Zivo'
const Pedir = ({ onde }: { onde: string }) => ({ t: onde, d: <>“{PRIMEIRO}”</>, faz: <Copiar texto={() => PRIMEIRO}>Copiar</Copiar> })
const NODE = 'Precisa do Node.js 18 ou mais novo no computador.'

interface Passo {
  t: string
  d?: ReactNode
  faz?: ReactNode
  /** Um texto para copiar, à vista. */
  codigo?: string
  /** Não é um passo: é outro jeito, com o ícone dele. */
  solto?: string
}
/** Os três passos de cada programa. */
function passosDe(p: Programa): { passos: Passo[]; nota?: ReactNode } {
  switch (p) {
    case 'claude':
      return {
        passos: [
          { t: 'Baixe a extensão do Zivo', d: 'Um arquivo pequeno, que já traz tudo.', faz: <Baixar /> },
          { t: 'Dê dois cliques no arquivo baixado', d: 'O Claude abre e mostra o Zivo. Clique em Instalar.' },
          Pedir({ onde: 'Peça no Claude' }),
        ],
        nota: 'É o Claude instalado no computador, no Windows ou no Mac. Se o arquivo não abrir, instale por ele nas configurações do Claude, em Extensões.',
      }
    case 'code':
      return {
        passos: [
          { t: 'Rode no terminal', codigo: comandoCode(), faz: <Copiar texto={comandoCode} aoCopiar={() => esperar('code')}>Copiar</Copiar> },
          { t: 'Abra o Claude Code', d: 'Em qualquer pasta.' },
          Pedir({ onde: 'Peça na conversa' }),
        ],
        nota: NODE,
      }
    case 'cursor':
      return {
        passos: [
          { t: 'Adicione ao Cursor', d: 'Ele abre já na tela de instalar.', faz: <Abrir link={linkCursor} para="cursor">Adicionar</Abrir> },
          { t: 'Confirme em Install' },
          Pedir({ onde: 'Peça no chat do Cursor' }),
        ],
        nota: NODE,
      }
    case 'vscode':
      return {
        passos: [
          { t: 'Adicione ao VS Code', d: 'Ele abre já na tela de instalar.', faz: <Abrir link={linkVscode} para="vscode">Adicionar</Abrir> },
          { t: 'Confirme em Install' },
          Pedir({ onde: 'Peça no chat, no modo Agent' }),
        ],
        nota: NODE,
      }
    default:
      return {
        passos: [
          { t: 'Cole na configuração de MCP do seu programa', codigo: ajusteMcp().replace(/\s*\n\s*/g, ' '), faz: <Copiar texto={ajusteMcp} aoCopiar={() => esperar('outro')}>Copiar</Copiar> },
          Pedir({ onde: 'Peça na conversa' }),
          { t: 'Prefere usar pelo terminal?', solto: IC.terminal, codigo: comandoTerminal(), faz: <Copiar texto={comandoTerminal} aoCopiar={() => esperar('outro')}>Copiar</Copiar> },
        ],
        nota: NODE + ' O ChatGPT ainda não serve: ele só aceita conexões que estão na internet, e esta fica no seu computador.',
      }
  }
}

function Conectar() {
  const programa = useConexao((s) => s.programa)
  const { passos, nota } = passosDe(programa)
  return (
    <>
      <div className="cxprogs" role="radiogroup" aria-label="Onde você usa a sua IA">
        {PROGRAMAS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === programa} onClick={() => mudarConexao({ programa: p.id })}>
            <i aria-hidden="true">
              <Traco d={p.d} />
            </i>
            <b>{p.n}</b>
            <small>{p.sub}</small>
          </button>
        ))}
      </div>
      <ol key={programa} className="cxpassos">
        {passos.map((p) => (
          <li key={p.t} className={p.solto && 'solto'}>
            {p.solto && (
              <i aria-hidden="true">
                <Traco d={p.solto} />
              </i>
            )}
            <div>
              <b>{p.t}</b>
              {p.d && <small>{p.d}</small>}
              {p.codigo && <code>{p.codigo}</code>}
            </div>
            {p.faz}
          </li>
        ))}
      </ol>
      {nota && <p className="cxpe">{nota}</p>}
    </>
  )
}

// ---------- o que pedir e o que já foi feito ----------

function Pedido({ k, txt }: (typeof PEDIDOS)[number]) {
  const [como, copiar] = useCopiar()
  return (
    <button type="button" title="Copiar para colar na conversa com a sua IA" onClick={() => copiar(txt)}>
      <i aria-hidden="true">
        <IconeVidro k={k} />
      </i>
      <span aria-live="polite">{como === 'sim' ? 'Copiado. Cole na conversa.' : txt}</span>
    </button>
  )
}

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
function Item({ f }: { f: Feito }) {
  return (
    <li className={'t-' + f.tipo} title={f.porque}>
      <i aria-hidden="true">
        <Traco d={f.tipo === 'mudou' ? IC.certo : f.tipo === 'olhou' ? IC.olho : IC.falhou} />
      </i>
      <span>
        <b>{f.quem}</b> {f.txt}
      </span>
      <time>{hora.format(f.hora)}</time>
      {f.tipo === 'mudou' && (
        <button
          type="button"
          className="mebt"
          onClick={() => {
            fecharJanelaLado()
            void verMudanca(f.nome, f.ver)
          }}
        >
          Ver
        </button>
      )}
    </li>
  )
}

function Usar() {
  const feitos = useConexao((s) => s.feitos)
  return (
    <>
      <div className="cxpedidos">
        {PEDIDOS.map((p) => (
          <Pedido key={p.txt} {...p} />
        ))}
      </div>
      <h3 className="cftit">O que a sua IA já fez</h3>
      {feitos.length ? (
        <ul className="cxfeitos">
          {feitos.map((f) => (
            <Item key={f.id} f={f} />
          ))}
        </ul>
      ) : (
        <p className="cxvazio">Cada mudança aparece aqui e no alto da tela, com o botão de desfazer.</p>
      )}
    </>
  )
}
