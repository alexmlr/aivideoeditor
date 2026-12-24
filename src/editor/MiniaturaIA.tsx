// Exportação → "Miniatura do vídeo": escolher um quadro do vídeo editado (opcional), o texto da capa, o formato e o
// estilo, e gerar com a IA (Higgsfield, Muse Image 2.0). As geradas ficam ao lado para baixar ou gravar na pasta.
import { useEffect, useRef, useState } from 'react'
import { permitir } from '../exportar/pasta'
import { useTrechos } from './agora'
import { BarraViva } from './BarraViva'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { fmtT } from './enquadramento'
import { IconeIA } from './IconeIA'
import { capturarQuadro, ESTILOS_MINI, gerarMiniatura, nomeMiniatura, quadroNoTempo, salvarNaPasta, USD_MINIATURA, useMiniaturas, type EstiloMini, type FormatoMini, type Miniatura } from './miniatura'
import { ehVertical } from './store'
import './miniatura.css'

const CUSTO = somar({ nome: 'Miniatura (Higgsfield · Muse Image 2.0)', usd: USD_MINIATURA })

export function MiniaturaIA({ pasta }: { pasta: FileSystemDirectoryHandle | null }) {
  const { fontes, ranges, edDur } = useTrechos()
  const vertical = ehVertical(fontes)
  const [formato, setFormato] = useState<FormatoMini>(vertical ? '9:16' : '16:9')
  const [usarQuadro, setUsarQuadro] = useState(true)
  const [x, setX] = useState(() => Math.min(edDur * 0.2, 8))
  const [quadro, setQuadro] = useState<{ blob: Blob; url: string } | null>(null)
  const [titulo, setTitulo] = useState('')
  const [estilo, setEstilo] = useState<EstiloMini>('impacto')
  const [extra, setExtra] = useState('')
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [grande, setGrande] = useState<Miniatura | null>(null)
  const lista = useMiniaturas((s) => s.lista)
  // Esc fecha a miniatura grande
  useEffect(() => {
    if (!grande) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && setGrande(null)
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [grande])

  // o quadro escolhido (capturado aqui; só sobe se "usar o quadro" estiver ligado)
  const pedido = useRef(0)
  useEffect(() => {
    if (!usarQuadro || !edDur) return
    const n = ++pedido.current
    const id = setTimeout(async () => {
      const { k, t } = quadroNoTempo(fontes, ranges, x)
      const f = fontes[k]
      if (!f?.url) return
      try {
        const blob = await capturarQuadro(f.url, t)
        if (n !== pedido.current) return
        setQuadro((q) => {
          if (q) URL.revokeObjectURL(q.url)
          return { blob, url: URL.createObjectURL(blob) }
        })
      } catch {
        /* sem quadro: gera só pelo texto */
      }
    }, 180)
    return () => clearTimeout(id)
  }, [x, usarQuadro, fontes, ranges, edDur])

  const gerar = async () => {
    setErro('')
    setAviso('')
    setGerando(true)
    try {
      const m = await gerarMiniatura({ titulo: titulo.trim(), estilo, extra: extra.trim(), formato, quadro: usarQuadro ? (quadro?.blob ?? null) : null })
      setGrande(m)
    } catch (e) {
      setErro(String((e as Error).message || e))
    } finally {
      setGerando(false)
    }
  }
  const baixar = (m: Miniatura) => {
    const a = document.createElement('a')
    a.href = m.url
    a.download = nomeMiniatura(m)
    a.click()
  }
  const gravar = async (m: Miniatura) => {
    if (!pasta) return
    try {
      if (!(await permitir(pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
      setAviso('✓ Gravada em ' + pasta.name + '/' + (await salvarNaPasta(pasta, m)))
    } catch (e) {
      setAviso('Não deu para gravar: ' + ((e as Error).message || e))
    }
  }

  return (
    <section className="card expcard minicard" aria-label="Miniatura do vídeo">
      <div className="minicab">
        <div className="lab">3. Miniatura do vídeo <span className="miniop">(opcional)</span></div>
        <span className="minitag">IA · Higgsfield</span>
      </div>
      <div className="minigrid">
        <div className="minicfg">
          <div className="minilin">
            <span className="minirot">Formato</span>
            <div className="mtxseg" role="radiogroup" aria-label="Formato da miniatura">
              {(
                [
                  ['16:9', 'YouTube (16:9)'],
                  ['9:16', 'Shorts e Reels (9:16)'],
                ] as const
              ).map(([f, n]) => (
                <button key={f} type="button" role="radio" aria-checked={formato === f} className={formato === f ? 'on' : ''} onClick={() => setFormato(f)}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="minilin miniq">
            <span className="minirot">Quadro</span>
            <div className="miniqcorpo">
              <label className="minisw">
                <input type="checkbox" checked={usarQuadro} onChange={(e) => setUsarQuadro(e.target.checked)} />
                <span>Usar um quadro do vídeo como base (você, o cenário)</span>
              </label>
              {usarQuadro && (
                <>
                  <div className={'miniqimg' + (vertical ? ' em-pe' : '')}>{quadro ? <img src={quadro.url} alt="Quadro escolhido" /> : <span>Carregando o quadro…</span>}</div>
                  <div className="miniqt">
                    <input type="range" min={0} max={Math.max(0.1, edDur - 0.1)} step={0.1} value={x} aria-label="Instante do quadro" onChange={(e) => setX(+e.target.value)} />
                    <b>{fmtT(x)}</b>
                  </div>
                  <small>Só este quadro é enviado à IA, e é apagado de lá assim que a miniatura volta. O vídeo não sai do seu computador.</small>
                </>
              )}
            </div>
          </div>

          <label className="minilin">
            <span className="minirot">Texto</span>
            <input className="minitx" type="text" maxLength={120} value={titulo} placeholder="Ex.: 3 erros que te fazem ser ignorado" onChange={(e) => setTitulo(e.target.value)} />
          </label>

          <div className="minilin">
            <span className="minirot">Estilo</span>
            <div className="miniest" role="radiogroup" aria-label="Estilo da miniatura">
              {ESTILOS_MINI.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={estilo === s.id} className={estilo === s.id ? 'on' : ''} title={s.d} onClick={() => setEstilo(s.id)}>
                  {s.nome}
                </button>
              ))}
            </div>
          </div>

          <label className="minilin">
            <span className="minirot">Detalhes</span>
            <textarea className="minitx" rows={2} maxLength={600} value={extra} placeholder="(opcional) Ex.: fundo azul, eu apontando para o texto, uma seta vermelha" onChange={(e) => setExtra(e.target.value)} />
          </label>

          <div className="miniacao">
            <button type="button" className="btnp btnia minibt" disabled={gerando || (usarQuadro && !quadro)} onClick={gerar}>
              {gerando ? <span className="iagira" aria-hidden="true" /> : <IconeIA />}
              {gerando ? 'Gerando a miniatura…' : lista.length ? 'Gerar outra miniatura' : 'Gerar miniatura com IA'}
            </button>
            <CustoEstimado est={CUSTO} />
            {gerando && <BarraViva pct={60} tipo="api" estado="viva" />}
            {erro && (
              <div className="expaviso" role="alert">
                {erro}
              </div>
            )}
          </div>
        </div>

        <div className="minires" aria-live="polite">
          {!lista.length ? (
            <div className="minivazio">
              <IconeIA />
              <span>As miniaturas geradas aparecem aqui, para baixar ou gravar na pasta do projeto.</span>
            </div>
          ) : (
            <>
              <div className="minilista">
                {lista.map((m) => (
                  <div key={m.id} className={'miniitem' + (m.formato === '9:16' ? ' em-pe' : '') + (grande?.id === m.id ? ' on' : '')}>
                    <button type="button" className="miniver" onClick={() => setGrande(m)} aria-label={'Ver a miniatura ' + m.id}>
                      <img src={m.url} alt={m.titulo ? 'Miniatura: ' + m.titulo : 'Miniatura ' + m.id} />
                    </button>
                    <div className="minibts">
                      <button type="button" onClick={() => baixar(m)}>
                        Baixar
                      </button>
                      <button type="button" disabled={!pasta} title={pasta ? 'Grava em ' + pasta.name + '/miniaturas' : 'Escolha a pasta do projeto (passo 1)'} onClick={() => gravar(m)}>
                        Gravar na pasta
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {aviso && <div className="tsub">{aviso}</div>}
            </>
          )}
        </div>
      </div>

      {grande && (
        <div className="minigrande" role="dialog" aria-label="Miniatura em tamanho grande" onClick={() => setGrande(null)}>
          <img src={grande.url} alt="Miniatura em tamanho grande" />
          <span>Clique para fechar</span>
        </div>
      )}
    </section>
  )
}
