// "Prepare a publicação" → Títulos e capítulos: a Zivo IA lê a fala do vídeo e escreve o que a pessoa cola em cada rede. Tudo pode ser editado aqui;
// cada campo tem o botão de copiar. Antes do primeiro pedido, uma página de exemplo com o quadro do próprio vídeo mostra o que vem.
import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { CAPITULO, hashtag, LIMITE, tagsYoutube, tempoCapitulo } from '../core/publicar'
import { trechosDoVideo, useTrechos } from './agora'
import { abrirPublicar } from './abaPublicar'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { useCopiar } from './copiar'
import { CustoEstimado } from './CustoEstimado'
import { baixarArquivo } from './downloads'
import { estimarPublicar, somar } from './estimativaIA'
import { falasDoVideo } from './falasVideo'
import { relogio } from './formato'
import { nomeExportacao } from '../core/plano'
import { usePedidoMini } from './miniatura'
import { Escolha } from './PecasMeio'
import { Escolhas, Grupo } from './PecasPublicar'
import { capitulosAgora, desfazerCapitulo, escreverTextos, mudarPublicacao, REDES, textoDaRede, tirarCapitulo, TONS, tudoEmTexto, usePublicar, voltarTextos, type Publicacao, type Rede } from './publicar'
import { useQuadroGrande } from './quadroGrande'
import { ehVertical, useEditor } from './store'

const CERTO = 'M6 12.5l4 4 8-9'
const COPIAR = 'M9 8.5h9a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 18 20.5H9A1.5 1.5 0 0 1 7.5 19v-9A1.5 1.5 0 0 1 9 8.5zM4.5 15.5V5A1.5 1.5 0 0 1 6 3.5h9.5'
const BAIXAR = 'M12 4.5v10.6M7.8 11.2l4.2 4.2 4.2-4.2M5.5 19.5h13'
const FORA = 'M14 5h5v5M19 5l-8 8M11 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4'
const X = 'M7 7l10 10M17 7L7 17'

/** Onde a pessoa publica, e quantas letras cabem no post. */
const SITES: Record<Rede, { url: string; max: number }> = {
  youtube: { url: 'https://studio.youtube.com', max: LIMITE.descricao },
  instagram: { url: 'https://www.instagram.com', max: 2200 },
  tiktok: { url: 'https://www.tiktok.com/tiktokstudio/upload', max: 4000 },
  linkedin: { url: 'https://www.linkedin.com/feed', max: 3000 },
}
/** Como cada tom começa a mesma história. */
const FALAS_TOM: Record<string, string> = { natural: 'Vou te mostrar como faço', chamativo: 'Ninguém te conta isso', serio: 'O guia passo a passo', leve: 'Errei tanto que virou aula' }

function Copiar({ texto, dica, children = 'Copiar', cheio }: { texto: () => string; dica?: string; children?: ReactNode; cheio?: boolean }) {
  const [como, copiar] = useCopiar()
  return (
    <button type="button" className={'mebt jpcopia' + (cheio ? ' cheio' : '') + (como === 'sim' ? ' foi' : '')} title={dica} onClick={() => copiar(texto())}>
      <Traco d={como === 'sim' ? CERTO : COPIAR} />
      <span aria-live="polite">{como === 'sim' ? 'Copiado' : como === 'nao' ? 'Não deu para copiar' : children}</span>
    </button>
  )
}
function Cartao({ className = '', nome, nota, acao, children }: { className?: string; nome: string; nota?: ReactNode; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className={'bloco jpcartao ' + className} aria-label={nome}>
      <header>
        <h3>{nome}</h3>
        {nota && <small>{nota}</small>}
        {acao}
      </header>
      {children}
    </section>
  )
}
/** Etiquetas que se tiram no × e se acrescentam escrevendo. */
function Etiquetas({ lista, mudar, rotulo, arrumar = (t) => t }: { lista: string[]; mudar: (l: string[]) => void; rotulo: string; arrumar?: (t: string) => string }) {
  const [nova, setNova] = useState('')
  const por = () => {
    const t = arrumar(nova.trim())
    if (t && t !== '#' && !lista.includes(t)) mudar([...lista, t])
    setNova('')
  }
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      por()
    } else if (e.key === 'Backspace' && !nova && lista.length) mudar(lista.slice(0, -1))
  }
  return (
    <div className="jptags" role="group" aria-label={rotulo}>
      {lista.map((t) => (
        <span key={t}>
          {t}
          <button type="button" aria-label={'Tirar ' + t} title="Tirar" onClick={() => mudar(lista.filter((x) => x !== t))}>
            <Traco d={X} />
          </button>
        </span>
      ))}
      <input type="text" value={nova} placeholder="Adicionar" aria-label={'Adicionar em ' + rotulo} maxLength={60} onChange={(e) => setNova(e.target.value)} onKeyDown={tecla} onBlur={por} />
    </div>
  )
}

/** Um capítulo: apagar o nome dele inteiro e sair do campo tira o capítulo. */
function Capitulo({ x, titulo, mudar, tirar }: { x: number; titulo: string; mudar: (t: string) => void; tirar: (titulo?: string) => void }) {
  const [vazio, setVazio] = useState(false)
  // (o nome inteiro, para o "Desfazer": apagando letra por letra, só a primeira sobraria)
  const inteiro = useRef(titulo)
  return (
    <li>
      <time>{tempoCapitulo(x)}</time>
      <input
        type="text"
        aria-label={'Capítulo em ' + tempoCapitulo(x)}
        maxLength={90}
        value={vazio ? '' : titulo}
        onFocus={() => (inteiro.current = titulo)}
        onChange={(e) => {
          setVazio(!e.target.value.trim())
          if (e.target.value.trim()) mudar(e.target.value)
        }}
        onBlur={() => vazio && tirar(inteiro.current)}
      />
      <button type="button" aria-label={'Tirar o capítulo ' + titulo} title="Tirar" onClick={() => tirar()}>
        <Traco d={X} />
      </button>
    </li>
  )
}

function Youtube({ r }: { r: Publicacao }) {
  const tirado = usePublicar((s) => s.tirado)
  const caps = capitulosAgora(r)
  const titulo = r.titulos[r.sel] ?? ''
  const trocar = (i: number, t: string) => mudarPublicacao({ titulos: r.titulos.with(i, t) })
  return (
    <div className="jpyt">
      <div>
        <Cartao className="jptitulos" nome="Título" nota={titulo.length + ' de ' + LIMITE.titulo + ' letras'} acao={<Copiar texto={() => titulo} />}>
          <ul>
            {r.titulos.map((t, i) => (
              <li key={i} className={i === r.sel ? 'on' : undefined}>
                {i === r.sel ? (
                  <label>
                    <i aria-hidden="true">
                      <Traco d={CERTO} />
                    </i>
                    <textarea rows={1} aria-label="O título escolhido" maxLength={LIMITE.titulo} value={t} onChange={(e) => trocar(i, e.target.value.replace(/\n/g, ' '))} />
                  </label>
                ) : (
                  <button type="button" title="Usar este título" onClick={() => mudarPublicacao({ sel: i })}>
                    <i aria-hidden="true" />
                    <span>{t}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao className="jpdesc" nome="Descrição" acao={<Copiar texto={() => textoDaRede(r, 'youtube')} dica="A descrição, os capítulos e as hashtags, prontos para colar">{caps.length ? 'Copiar com os capítulos' : 'Copiar'}</Copiar>}>
          <textarea aria-label="Descrição" maxLength={LIMITE.descricao} value={r.descricao} onChange={(e) => mudarPublicacao({ descricao: e.target.value })} />
          <Etiquetas rotulo="Hashtags" lista={r.hashtags} mudar={(hashtags) => mudarPublicacao({ hashtags })} arrumar={hashtag} />
        </Cartao>
      </div>
      <div>
        <Cartao
          className="jpcaps"
          nome="Capítulos"
          nota={caps.length > 0 && caps.length}
          acao={
            <>
              {tirado && (
                <button type="button" className="vzlink" title={'Trazer de volta: ' + tirado.c.titulo} onClick={desfazerCapitulo}>
                  Desfazer
                </button>
              )}
              {caps.length > 0 && <Copiar texto={() => caps.map((c) => tempoCapitulo(c.x) + ' ' + c.titulo).join('\n')} />}
            </>
          }
        >
          {caps.length ? (
            <ol>
              {caps.map((c) => (
                <Capitulo
                  key={c.i}
                  x={c.x}
                  titulo={r.capitulos[c.i].titulo}
                  mudar={(t) => mudarPublicacao({ capitulos: r.capitulos.with(c.i, { ...r.capitulos[c.i], titulo: t }) })}
                  tirar={(titulo) => tirarCapitulo(c.i, titulo)}
                />
              ))}
            </ol>
          ) : (
            <p className="jpnota">
              O vídeo ficou sem capítulos: o YouTube pede pelo menos {CAPITULO.min}, com {CAPITULO.dur} segundos ou mais cada um.
            </p>
          )}
        </Cartao>
        <Cartao nome="Tags" nota={tagsYoutube(r.tags).length + ' de ' + LIMITE.tags} acao={<Copiar texto={() => tagsYoutube(r.tags)} />}>
          <Etiquetas rotulo="Tags" lista={r.tags} mudar={(tags) => mudarPublicacao({ tags })} />
        </Cartao>
        {r.capas.length > 0 && (
          <Cartao className="jpcapas" nome="Texto para a miniatura">
            <div className="jpideias">
              {r.capas.map((c) => (
                <button
                  key={c}
                  type="button"
                  title="Criar a miniatura com este texto"
                  onClick={() => {
                    usePedidoMini.setState({ titulo: c })
                    abrirPublicar('miniatura')
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </Cartao>
        )}
      </div>
    </div>
  )
}

function Post({ r, rede, nome }: { r: Publicacao; rede: Rede; nome: string }) {
  const quadro = useQuadroGrande()
  const texto = r.posts[rede] ?? ''
  const { max } = SITES[rede]
  return (
    <div className="jppost">
      <figure className={rede + (quadro ? '' : ' sem')} aria-hidden="true">
        {quadro && <img src={quadro} alt="" />}
        <i />
      </figure>
      <Cartao nome={'Texto do ' + nome} nota={textoDaRede(r, rede).length + ' de ' + max.toLocaleString('pt-BR') + ' letras'} acao={<Copiar cheio texto={() => textoDaRede(r, rede)} dica="O texto com as hashtags, pronto para colar" />}>
        <textarea aria-label={'Texto do ' + nome} maxLength={max} value={texto} onChange={(e) => mudarPublicacao({ posts: { ...r.posts, [rede]: e.target.value } })} />
        <Etiquetas rotulo="Hashtags" lista={r.hashtags} mudar={(hashtags) => mudarPublicacao({ hashtags })} arrumar={hashtag} />
      </Cartao>
    </div>
  )
}

/** Antes do primeiro pedido: a página do vídeo com o quadro dele e, no lugar dos textos, as linhas que a IA vai escrever. */
function Maquete({ indo }: { indo: boolean }) {
  const quadro = useQuadroGrande()
  const titulo = useEditor((s) => s.titulo.trim())
  const { edDur, fontes } = trechosDoVideo()
  const partes = [0, 0.22, 0.47, 0.71]
  return (
    <div className={'jpmaquete' + (indo ? ' indo' : '')} aria-hidden="true">
      <section>
        <figure className={ehVertical(fontes) ? 'em-pe' : undefined}>
          {quadro && <img src={quadro} alt="" />}
          <i />
          <span>
            {partes.slice(1).map((p) => (
              <u key={p} style={{ left: p * 100 + '%' }} />
            ))}
          </span>
          <time>{relogio(edDur)}</time>
        </figure>
        <h3>{titulo || 'O título que faz a pessoa clicar'}</h3>
        <p>
          <s style={{ width: '96%' }} />
          <s style={{ width: '88%' }} />
          <s style={{ width: '61%' }} />
        </p>
      </section>
      <aside>
        <div>
          <h4>Capítulos</h4>
          {partes.map((p, i) => (
            <p key={p}>
              <time>{relogio(p * edDur)}</time>
              <s style={{ width: [58, 72, 44, 63][i] + '%' }} />
            </p>
          ))}
        </div>
        <div>
          <h4>Tags</h4>
          <p>
            {[64, 88, 52, 76, 60].map((w) => (
              <s key={w} style={{ width: w }} />
            ))}
          </p>
        </div>
        <div>
          <h4>Posts para as redes</h4>
          {REDES.slice(1).map((x, i) => (
            <p key={x.id}>
              <b>{x.n}</b>
              <s style={{ width: [52, 38, 46][i] + '%' }} />
            </p>
          ))}
        </div>
      </aside>
    </div>
  )
}

export function AbaTextos() {
  const { tom, pontos, r, rede, antes, voltou, indo, erro } = usePublicar()
  const { items, fontes } = useTrechos()
  const est = useMemo(() => {
    const falas = falasDoVideo()
    return falas.length ? somar({ nome: 'Textos para publicar (Claude)', usd: estimarPublicar(falas.reduce((a, f) => a + f.t.length, 0), falas.length) }) : null
  }, [items, fontes]) // eslint-disable-line react-hooks/exhaustive-deps
  const dela = REDES.find((x) => x.id === rede)!
  return (
    <>
      <Escolhas
        pe={
          <>
            <BotaoIA pct={indo} off={!est || indo != null} aoClicar={() => void escreverTextos()}>
              {indo != null ? 'Escrevendo… ' + Math.round(indo * 100) + '%' : r ? 'Escrever outros com Zivo IA' : 'Escrever com Zivo IA'}
            </BotaoIA>
            {erro && indo == null && (
              <p className="vzerro" role="alert">
                {erro}
              </p>
            )}
            <CustoEstimado est={est} rotulo="Custo estimado" />
            {antes && indo == null && (
              <button type="button" className="vzlink" onClick={voltarTextos}>
                {voltou ? 'Ir para os textos mais novos' : 'Voltar para os textos de antes'}
              </button>
            )}
          </>
        }
      >
        <Grupo nome="Jeito de escrever">
          <div className="jptons" role="radiogroup" aria-label="Jeito de escrever">
            {TONS.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={t.id === tom} onClick={() => usePublicar.setState({ tom: t.id })}>
                <b>{t.n}</b>
                <small>“{FALAS_TOM[t.id]}”</small>
              </button>
            ))}
          </div>
        </Grupo>
        <label className="mecampo jplivre">
          <span>O que não pode faltar? (opcional)</span>
          <textarea rows={2} maxLength={600} value={pontos} placeholder="Ex.: o link do curso, o nome do convidado, chamar para se inscrever" onChange={(e) => usePublicar.setState({ pontos: e.target.value })} />
        </label>
      </Escolhas>
      {r ? (
        <div className={'jpresult pr-local' + (indo != null ? ' espera' : '')} inert={indo != null}>
          <div className="jpbarra">
            <Escolha rotulo="Onde vai ser publicado" atual={rede} escolher={(x) => usePublicar.setState({ rede: x })} opcoes={REDES.map(({ id, n }) => ({ id, n }))} />
            <button type="button" className="mebt" title="Os textos de todas as redes num arquivo só" onClick={() => baixarArquivo(tudoEmTexto(r), nomeExportacao(fontes) + '_publicacao.txt')}>
              <Traco d={BAIXAR} />
              Baixar tudo
            </button>
            <a className="mebt" href={SITES[rede].url} target="_blank" rel="noreferrer">
              <Traco d={FORA} />
              Abrir o {dela.n}
            </a>
          </div>
          {rede === 'youtube' ? <Youtube r={r} /> : <Post key={rede} r={r} rede={rede} nome={dela.n} />}
        </div>
      ) : (
        <Maquete indo={indo != null} />
      )}
    </>
  )
}
