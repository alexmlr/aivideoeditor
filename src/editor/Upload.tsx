// Etapa 1: Upload do vídeo (um ou vários arquivos), enquadramento, opções da transcrição e roteiro opcional.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { lerRoteiro } from '../lib/roteiro'
import { CustoEstimado } from './CustoEstimado'
import { montarPedido } from './decupagem'
import { BarraProcesso, EditorShell } from './EditorShell'
import { charsPedidoPorDuracao, estimarDecupagem, estimarTranscricao, somar, type Estimativa } from './estimativaIA'
import { EnquadramentoEditor } from './EnquadramentoEditor'
import { continuarSemIA, enviar, escolherVideos, fmtDur, fmtTamanho, moverParte, resumoProcesso } from './processar'
import { ehVertical, ETAPAS_PROC, useEditor } from './store'
import { IDIOMAS, MOTORES, type Idioma, type Motor } from './transcricao'
import { apagarVideoTeste, resumoVideoTeste, salvarVideoTeste, usarVideoTeste, type ResumoVideoTeste } from './videoTeste'

/** Vídeo de teste (só administradores): salva o vídeo processado neste navegador e abre ele de novo sem gastar créditos. */
function VideoTeste() {
  const pronto = useEditor((s) => s.pronto)
  const nav = useNavigate()
  const [resumo, setResumo] = useState<ResumoVideoTeste | null>(null)
  const [ocupado, setOcupado] = useState<'' | 'salvar' | 'usar' | 'apagar'>('')
  const [msg, setMsg] = useState<{ txt: string; erro?: boolean } | null>(null)

  const atualizar = () => resumoVideoTeste().then(setResumo)
  useEffect(() => {
    atualizar()
  }, [])

  const fazer = async (o: 'salvar' | 'usar' | 'apagar', acao: () => Promise<unknown>, ok: string) => {
    setOcupado(o)
    setMsg(null)
    try {
      await acao()
      setMsg({ txt: ok })
      return true
    } catch (e) {
      setMsg({ txt: (e as Error)?.message || String(e), erro: true })
      return false
    } finally {
      setOcupado('')
      atualizar()
    }
  }

  return (
    <div className="exemplo vteste">
      <div>
        <b>Vídeo de teste</b> <span className="tsub">· só administradores</span>
      </div>
      <div className="tsub">
        Salva neste navegador o vídeo já transcrito e decupado. Depois, “Usar o vídeo de teste” abre ele direto nos cortes, sem gastar
        créditos de transcrição e IA.
      </div>
      {resumo ? (
        <div className="tsub">
          Salvo: <b>{resumo.nome}</b> · {fmtTamanho(resumo.tamanho)} · {new Date(resumo.salvoEm).toLocaleString('pt-BR')}
        </div>
      ) : (
        <div className="tsub">Nenhum vídeo de teste salvo.</div>
      )}
      <div className="vteste-acoes">
        <button
          type="button"
          disabled={!pronto || !!ocupado}
          title={pronto ? 'Substitui o vídeo de teste salvo' : 'Processe um vídeo (Enviar) para poder salvar'}
          onClick={() => fazer('salvar', salvarVideoTeste, '✓ Vídeo de teste salvo.')}
        >
          {ocupado === 'salvar' ? 'Salvando…' : 'Salvar como vídeo de teste'}
        </button>
        <button
          type="button"
          className="primary"
          disabled={!resumo || !!ocupado}
          onClick={async () => {
            if (await fazer('usar', usarVideoTeste, '')) nav('/cortes')
          }}
        >
          {ocupado === 'usar' ? 'Abrindo…' : 'Usar o vídeo de teste'}
        </button>
        {resumo && (
          <button type="button" disabled={!!ocupado} onClick={() => fazer('apagar', apagarVideoTeste, 'Vídeo de teste removido.')}>
            Remover
          </button>
        )}
      </div>
      {msg?.txt && <div className={'msg ' + (msg.erro ? 'err' : 'ok')}>{msg.txt}</div>}
    </div>
  )
}

const ICO_UPLOAD = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Custo de "Enviar" (e "Tentar de novo"): a transcrição das partes ainda sem texto e a decupagem. */
function estimativaEnvio(ed: ReturnType<typeof useEditor.getState>): Estimativa | null {
  if (!ed.fontes.length || ed.fontes.some((f) => !(f.dur && f.dur > 0))) return null
  const semTexto = ed.fontes.filter((f) => !f.tr).reduce((a, f) => a + (f.dur || 0), 0)
  const total = ed.fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const chars =
    !semTexto && ed.segs?.length
      ? montarPedido(ed.segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: ed.roteiro }).length
      : charsPedidoPorDuracao(total, ed.roteiro.trim().length)
  return somar({ nome: 'Transcrição (ElevenLabs)', usd: estimarTranscricao(semTexto) }, { nome: 'Decupagem (Claude)', usd: estimarDecupagem(chars) })
}

export function Upload() {
  const ed = useEditor()
  const { perfil } = useAuth()
  const nav = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const rotRef = useRef<HTMLInputElement>(null)
  const [sobre, setSobre] = useState(false)
  const [sobreRot, setSobreRot] = useState(0)
  const [pisca, setPisca] = useState<{ ids: number[]; n: number }>({ ids: [], n: 0 })
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)

  const N = ed.fontes.length
  const vertical = ehVertical(ed.fontes)
  const sel = ed.fontes.find((f) => f.id === ed.fonteSel) || ed.fontes[0]
  const lidos = ed.proc?.estados[0] === 'ok'
  const erro = ed.proc?.estados.includes('err')
  const rodando = ed.proc?.estados.includes('run')
  const podeMover = N > 1 && !ed.enviado && !ed.pronto
  const copiando = ed.fontes.some((f) => f.proxying)
  const r = resumoProcesso(ed.proc, N, copiando)
  const total = ed.fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const transcritoAntes = ed.motorInfo.startsWith('A transcrição atual')
  const custo = perfil?.role === 'admin' && !rodando ? estimativaEnvio(ed) : null

  const carregarRoteiro = async (f: File) => {
    try {
      const t = await lerRoteiro(f)
      ed.set({ roteiro: t, roteiroInfo: `${f.name} · ${t.length} caracteres` })
    } catch (e) {
      ed.set({ roteiroInfo: 'Não deu para ler: ' + ((e as Error)?.message || e) })
    }
  }

  const trocar = (
    <button type="button" className="enqtrocar" onClick={() => inputRef.current?.click()}>
      Trocar vídeos
    </button>
  )
  const editorVisivel = !!sel && !!(sel.thumb || sel.ok)

  return (
    <EditorShell etapa="up">
      <div className="upv">
        <div className="mhead">
          <h1>Envie o vídeo bruto</h1>
          <p>O vídeo fica no seu computador. Só o áudio vai para a transcrição.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="video/*,.mxf,.mts,.m2ts,.mkv"
          multiple
          hidden
          onChange={(ev) => {
            escolherVideos(ev.target.files)
            ev.target.value = ''
          }}
        />
        <div className="upgrid">
          <div>
            {!N ? (
              <div
                className={'drop' + (sobre ? ' over' : '')}
                onDragEnter={(ev) => {
                  ev.preventDefault()
                  setSobre(true)
                }}
                onDragOver={(ev) => {
                  ev.preventDefault()
                  setSobre(true)
                }}
                onDragLeave={() => setSobre(false)}
                onDrop={(ev) => {
                  ev.preventDefault()
                  setSobre(false)
                  escolherVideos(ev.dataTransfer?.files ?? null)
                }}
              >
                <span className="dic">{ICO_UPLOAD}</span>
                <h2>Arraste o vídeo (ou as partes) para cá</h2>
                <p>ou</p>
                <button className="btnp" type="button" onClick={() => inputRef.current?.click()}>
                  Selecionar vídeos
                </button>
                <p>Qualquer formato e tamanho · o arquivo não sai do seu computador</p>
              </div>
            ) : (
              <div>
                {editorVisivel && (
                  <EnquadramentoEditor
                    key={sel.id}
                    fonte={sel}
                    fontes={ed.fontes}
                    vertical={vertical}
                    trocar={trocar}
                    aoPiscar={(ids) => setPisca((p) => ({ ids, n: p.n + 1 }))}
                  />
                )}
                <div className="flist">
                  {ed.fontes.map((f, i) => (
                    <div
                      key={f.id + '-' + (pisca.ids.includes(f.id) ? pisca.n : 0)}
                      className={
                        'fcard' + (f === sel ? ' sel' : '') + (pisca.ids.includes(f.id) ? ' pisca' : '') + (arrastando === i ? ' arrastando' : '') + (alvo === i && arrastando !== i ? ' alvo' : '')
                      }
                      title="Clique para ajustar o enquadramento"
                      onClick={() => ed.set({ fonteSel: f.id })}
                      draggable={podeMover}
                      onDragStart={(ev) => {
                        setArrastando(i)
                        ev.dataTransfer.effectAllowed = 'move'
                        ev.dataTransfer.setData('text/plain', String(i))
                      }}
                      onDragEnd={() => {
                        setArrastando(null)
                        setAlvo(null)
                      }}
                      onDragOver={(ev) => {
                        if (arrastando == null) return
                        ev.preventDefault()
                        setAlvo(i)
                      }}
                      onDrop={(ev) => {
                        ev.preventDefault()
                        if (arrastando != null && arrastando !== i) moverParte(arrastando, i)
                        setArrastando(null)
                        setAlvo(null)
                      }}
                    >
                      <div className="fthumb">
                        {f.thumb ? <img alt="" src={f.thumb} /> : f.ok === false ? 'O navegador não exibe este formato. A prévia usará uma cópia leve.' : 'lendo…'}
                      </div>
                      <div>
                        {N > 1 && <div className="fparte">Parte {i + 1}</div>}
                        <div className="fname" title={f.name}>
                          {f.name}
                        </div>
                        <div className="fmeta">{[fmtTamanho(f.size), f.dur && f.dur > 0 ? fmtDur(f.dur) : null, f.w ? `${f.w}×${f.h}` : null].filter(Boolean).join(' · ')}</div>
                        {f.pxmsg && <div className="fmeta">{f.pxmsg}</div>}
                      </div>
                      {podeMover && (
                        <div className="fmove">
                          <button type="button" title="Para antes" disabled={i === 0} onClick={(ev) => (ev.stopPropagation(), moverParte(i, i - 1))}>
                            ←
                          </button>
                          <button type="button" title="Para depois" disabled={i === N - 1} onClick={(ev) => (ev.stopPropagation(), moverParte(i, i + 1))}>
                            →
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="fltools">
                  <span className="tsub">{N > 1 ? `${N} partes · ${fmtDur(total)} no total · a ordem também pode ser trocada na etapa Cortes` : ''}</span>
                  {!editorVisivel && trocar}
                </div>
                {erro && ed.proc && (
                  <ol className="proc">
                    {ETAPAS_PROC.map((s, i) => {
                      const st = ed.proc!.estados[i]
                      const dir = st === 'ok' ? ed.proc!.msgs[i] || 'pronto' : st === 'run' ? Math.round(ed.proc!.pct[i]) + '%' : st === 'err' ? 'erro' : ''
                      return (
                        <li key={i} className={st}>
                          <span className="pd">{st === 'ok' ? '✓' : st === 'err' ? '!' : i + 1}</span>
                          <span>
                            {s.t} <small>· {i === 2 ? `${s.d} · ${ed.idioma}` : s.d}</small>
                          </span>
                          <small>{dir}</small>
                          <span className="bar">
                            <i style={{ width: (st === 'err' ? 100 : st === 'ok' ? 100 : ed.proc!.pct[i]) + '%' }} />
                          </span>
                          {st === 'err' && ed.proc!.msgs[i] && <small className="perr">{ed.proc!.msgs[i]}</small>}
                        </li>
                      )
                    })}
                  </ol>
                )}
                {lidos && !ed.enviado && !erro && (
                  <div className="upnote">
                    {(N > 1 ? 'Vídeos prontos. Confira a ordem das partes. ' : 'Vídeo pronto. ') +
                      'Se tiver o roteiro, cole ou envie o arquivo ao lado. Depois clique em Enviar para extrair o áudio, transcrever e decupar.'}
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="opts" aria-label="Opções da transcrição">
            <div>
              <label className="lab" htmlFor="idioma">
                Idioma da fala
              </label>
              <select id="idioma" value={ed.idioma} onChange={(ev) => ed.set({ idioma: ev.target.value as Idioma })}>
                {Object.entries(IDIOMAS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <div className="tsub">Define o motor de transcrição mais adequado.</div>
            </div>
            <div>
              <span className="lab">Pessoas falando</span>
              <div className="seg full" role="group" aria-label="Pessoas falando">
                {[
                  [1, '1'],
                  [2, '2'],
                  [3, '3 ou mais'],
                ].map(([v, t]) => (
                  <button key={v} type="button" className={ed.falantes === v ? 'on' : ''} aria-pressed={ed.falantes === v} onClick={() => ed.set({ falantes: v as number })}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="tsub">Ajuda a separar as vozes na transcrição.</div>
            </div>
            <div
              className={'rotin' + (sobreRot > 0 ? ' over' : '')}
              onDragEnter={(ev) => {
                ev.preventDefault()
                setSobreRot((n) => n + 1)
              }}
              onDragOver={(ev) => {
                ev.preventDefault()
                ev.stopPropagation()
              }}
              onDragLeave={() => setSobreRot((n) => Math.max(0, n - 1))}
              onDrop={(ev) => {
                ev.preventDefault()
                ev.stopPropagation()
                setSobreRot(0)
                const f = ev.dataTransfer?.files[0]
                if (f) carregarRoteiro(f)
              }}
            >
              <label className="lab" htmlFor="roteiro">
                Roteiro (opcional)
              </label>
              <textarea
                id="roteiro"
                rows={5}
                spellCheck={false}
                placeholder="Cole aqui o texto do roteiro ou arraste o arquivo para cá"
                value={ed.roteiro}
                onChange={(ev) => {
                  const n = ev.target.value.trim().length
                  ed.set({ roteiro: ev.target.value, roteiroInfo: n ? n + ' caracteres' : '' })
                }}
              />
              <div className="rotact">
                <button type="button" onClick={() => rotRef.current?.click()}>
                  Enviar arquivo
                </button>
                <span className="tsub">{ed.roteiroInfo || '.txt, .md ou .docx'}</span>
              </div>
              <input
                ref={rotRef}
                type="file"
                accept=".txt,.md,.docx,.srt,.vtt,text/plain"
                hidden
                onChange={(ev) => {
                  const f = ev.target.files?.[0]
                  ev.target.value = ''
                  if (f) carregarRoteiro(f)
                }}
              />
              <div className="tsub">Com o roteiro, a IA compara com o que foi gravado: falas puladas e trechos diferentes aparecem na etapa Validação.</div>
            </div>
            <div>
              <span className="lab">Blocos</span>
              <label className="sw" htmlFor="blocosAuto">
                <span className="swt">
                  <b>Sugestão automática de separação em blocos</b>
                </span>
                <input type="checkbox" id="blocosAuto" role="switch" checked={ed.blocosAuto} onChange={(ev) => ed.setBlocosAuto(ev.target.checked)} />
                <span className="knob" aria-hidden="true" />
              </label>
              <div className="tsub">Desligado, tudo começa num bloco só e você cria os blocos com o + ao lado das falas.</div>
            </div>
            <div>
              <span className="lab">Motor da transcrição</span>
              <div className="seg full" role="group" aria-label="Motor da transcrição">
                {(
                  [
                    ['scribe_v3', 'Scribe v3 · novo'],
                    ['scribe_v2', 'Scribe v2 · padrão'],
                    ['scribe_v1', 'Scribe v1'],
                  ] as [Motor, string][]
                ).map(([v, t]) => (
                  <button key={v} type="button" className={ed.motor === v ? 'on' : ''} aria-pressed={ed.motor === v} onClick={() => ed.setMotor(v)}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="tsub">{ed.motorInfo}</div>
            </div>
            {ed.podeExemplo && (import.meta.env.DEV || perfil?.role === 'admin') && (
              <div className="exemplo">
                Enquanto a chave da ElevenLabs não estiver configurada, dá para seguir com uma <b>transcrição de exemplo</b> (o texto não corresponde ao
                áudio). Serve só para testar as próximas etapas; não gasta créditos.
                <br />
                <button type="button" onClick={() => enviar({ exemplo: true })}>
                  Continuar com a transcrição de exemplo
                </button>
              </div>
            )}
            {ed.podeDecExemplo && (import.meta.env.DEV || perfil?.role === 'admin') && (
              <div className="exemplo">
                Enquanto a chave da Anthropic não estiver configurada, dá para seguir com uma <b>decupagem de exemplo</b> (cortes e blocos
                simples, feitos sem IA). Serve só para testar as próximas etapas; não gasta créditos.
                <br />
                <button type="button" onClick={() => enviar({ decExemplo: true })}>
                  Continuar com a decupagem de exemplo
                </button>
              </div>
            )}
            {N > 0 && (
              <div className="upact">
                {/* progresso logo acima do Enviar: quem clica vê o andamento ali mesmo */}
                <BarraProcesso {...r} mini />
                {lidos && (
                  <button className="btnp" type="button" disabled={ed.enviado} onClick={() => enviar()}>
                    {ed.enviado ? 'Enviado' : transcritoAntes ? `Transcrever de novo com o ${MOTORES[ed.motor]}` : 'Enviar'}
                  </button>
                )}
                {lidos && !ed.enviado && <CustoEstimado est={custo} />}
                <button className="btnp" type="button" disabled={!ed.pronto} onClick={() => nav('/cortes')}>
                  Ir para os cortes
                </button>
                {erro && !rodando && (
                  <button type="button" onClick={() => enviar()}>
                    Tentar de novo
                  </button>
                )}
                {erro && !rodando && <CustoEstimado est={custo} />}
                {ed.podeSemIA && !rodando && (
                  <button type="button" onClick={continuarSemIA}>
                    Continuar sem a IA
                  </button>
                )}
              </div>
            )}
            {perfil?.role === 'admin' && <VideoTeste />}
          </aside>
        </div>
      </div>
    </EditorShell>
  )
}

