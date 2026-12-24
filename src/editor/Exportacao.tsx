// Etapa Exportação: grava na pasta do projeto o XML (Premiere e DaVinci, com os motions em .mov e os sons) e o MP4
// final renderizado no navegador. O vídeo bruto não sai do computador.
import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { rowKeepDur } from '../core/trechos'
import { exportarProjeto, type Progresso, type ResultadoExportacao } from '../exportar/exportar'
import { caminhoDaPasta, conferirCaminho, escolherPasta, limparCaminho, pastaSalva, permitir, salvarCaminho, temPastas, type CaminhoAchado } from '../exportar/pasta'
import { useTrechos } from './agora'
import { BarraViva } from './BarraViva'
import { PainelIA } from './BotaoInsercaoIA'
import { BotoesHistorico } from './BotoesHistorico'
import { EditorShell } from './EditorShell'
import { fmtDur } from './formato'
import { MiniaturaIA } from './MiniaturaIA'
import { IconeSkill } from './PainelSkillsIA'
import { abrirPainelIA, skillPorId, type IdSkill } from './skillsIA'
import { useMotion } from './motionEstado'
import { useEditor } from './store'

const PREF = 'edv-exp-saidas'
function lerSaidas(): { xml: boolean; mp4: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(PREF) || '')
    if (v && typeof v.xml === 'boolean' && typeof v.mp4 === 'boolean') return v
  } catch {
    /* padrão */
  }
  return { xml: true, mp4: true }
}

const fmtMin = (s: number) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0')

/** Baixa o XML pelo navegador (além da cópia gravada na pasta do projeto). */
function baixar(xml: string, nome: string) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function Exportacao() {
  const pronto = useEditor((s) => s.pronto)
  const insertsOk = useEditor((s) => s.insertsOk)
  const motions = useEditor((s) => s.motions)
  const { items, fontes, fps, edDur } = useTrechos()
  const [pasta, setPasta] = useState<FileSystemDirectoryHandle | null>(null)
  const [caminho, setCaminho] = useState('')
  // de onde veio o caminho: preenchido pelo app (certo ou só sugerido) ou digitado
  const [como, setComo] = useState<CaminhoAchado['como']>('')
  const [saidas, setSaidas] = useState(lerSaidas)
  const [prog, setProg] = useState<Progresso | null>(null)
  const [erro, setErro] = useState('')
  const [res, setRes] = useState<ResultadoExportacao | null>(null)
  const parar = useRef(false)
  const suporta = temPastas()

  useEffect(() => {
    let vivo = true
    pastaSalva().then(async (h) => {
      if (!h) return
      const a = await caminhoDaPasta(h)
      if (!vivo) return
      setPasta(h)
      setCaminho(a.c)
      setComo(a.como)
    })
    return () => {
      vivo = false
    }
  }, [])
  // não deixa fechar a aba no meio da exportação
  useEffect(() => {
    if (!prog || prog.pct >= 1) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', f)
    return () => removeEventListener('beforeunload', f)
  }, [prog])

  if (!pronto || !insertsOk) return <Navigate to="/editor" replace />

  const falas = items.filter((i) => i.type === 'row' && !i.cut && i.v && i.v.kind !== 'ap' && rowKeepDur(i, fontes, fps) > 0)
  const nIns = falas.length
  const nYt = falas.filter((i) => i.type === 'row' && i.v!.kind === 'yt').length
  const ocupado = !!prog && prog.pct < 1 && !erro
  const probCaminho = pasta && saidas.xml ? conferirCaminho(limparCaminho(caminho), pasta.name) : ''
  const pode = suporta && !ocupado && (saidas.xml || saidas.mp4) && !!pasta && !probCaminho

  const mudarSaida = (k: 'xml' | 'mp4', v: boolean) => {
    const n = { ...saidas, [k]: v }
    setSaidas(n)
    try {
      localStorage.setItem(PREF, JSON.stringify(n))
    } catch {
      /* sem localStorage */
    }
  }
  const trocarPasta = async () => {
    setErro('')
    try {
      const h = await escolherPasta()
      if (!h) return
      const a = await caminhoDaPasta(h)
      setPasta(h)
      setCaminho(a.c)
      setComo(a.como)
      setRes(null)
    } catch (e) {
      setErro('Não deu para abrir a pasta: ' + ((e as Error).message || e))
    }
  }
  const exportar = async () => {
    if (!pasta) return
    setErro('')
    setRes(null)
    parar.current = false
    try {
      if (!(await permitir(pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
      const c = limparCaminho(caminho)
      if (saidas.xml) await salvarCaminho(pasta, c)
      const mo = useMotion.getState()
      setProg({ txt: 'Começando…', pct: 0 })
      const r = await exportarProjeto({ pasta, caminho: c, estilo: mo.estilo, somOn: mo.somOn, xml: saidas.xml, mp4: saidas.mp4, prog: setProg, parar: () => parar.current })
      setRes(r)
      if (r.xml && r.nomeXml) baixar(r.xml, r.nomeXml)
    } catch (e) {
      setErro(String((e as Error).message || e))
    }
  }

  return (
    <EditorShell etapa="ex">
      <div className="upv expv">
        <div className="mhead">
          <h1>Finalize o vídeo</h1>
          <p>Crie a miniatura e exporte. Tudo é gerado no seu computador e gravado na pasta do projeto: o vídeo bruto não é enviado para nenhum servidor.</p>
          <BotoesHistorico />
        </div>
        {!suporta && (
          <div className="expaviso" role="alert">
            Este navegador não grava arquivos numa pasta. Use o Google Chrome ou o Microsoft Edge no computador para exportar.
          </div>
        )}
        <MiniaturaIA pasta={pasta} />

        <div className="expgrid">
          <section className="card expcard" aria-label="Pasta do projeto">
            <div className="lab">2. Pasta do projeto</div>
            <div className="exppasta">
              <span className={'expnome' + (pasta ? '' : ' vazio')}>{pasta ? '📁 ' + pasta.name : 'Nenhuma pasta escolhida'}</span>
              <button type="button" onClick={trocarPasta} disabled={!suporta || ocupado}>
                {pasta ? 'Trocar pasta' : 'Escolher pasta'}
              </button>
            </div>
            <div className="tsub">
              Coloque o vídeo original nesta pasta (ou numa subpasta): o XML já abre com ele ligado. Os motions vão para <b>motion</b> e os
              vídeos do banco para <b>inserts</b>.
            </div>
            {pasta && saidas.xml && (
              <label className="expcam">
                <span className="lab">Caminho desta pasta no computador</span>
                <input
                  type="text"
                  value={caminho}
                  placeholder={'Ex.: C:\\Users\\voce\\Videos\\' + pasta.name}
                  spellCheck={false}
                  onChange={(e) => {
                    setCaminho(e.target.value)
                    setComo('')
                    const c = limparCaminho(e.target.value)
                    if (!conferirCaminho(c, pasta.name)) void salvarCaminho(pasta, c)
                  }}
                  disabled={ocupado}
                />
                <span className={'tsub' + (probCaminho && caminho ? ' experr' : como === 'sugerido' ? ' expwarn' : '')}>
                  {probCaminho && caminho
                    ? probCaminho
                    : como === 'certo'
                      ? '✓ Preenchido automaticamente.'
                      : como === 'sugerido'
                        ? 'Sugerido pela última pasta usada: confira se é este mesmo antes de exportar.'
                        : caminho
                          ? '✓ Guardado: esta pasta e as que estão dentro dela já vêm preenchidas da próxima vez.'
                          : 'O navegador não informa onde a pasta fica. No Explorer, abra a pasta, clique na barra de endereço, copie e cole aqui (só na primeira vez).'}
                </span>
              </label>
            )}
          </section>

          <section className="card expcard" aria-label="O que exportar">
            <div className="lab">3. O que exportar</div>
            <label className="expopt">
              <input type="checkbox" checked={saidas.xml} disabled={ocupado} onChange={(e) => mudarSaida('xml', e.target.checked)} />
              <span>
                <b>XML para o Premiere e o DaVinci</b>
                <small>A sequência editada para continuar no editor: cortes, inserts, motions (.mov com transparência) e efeitos sonoros.</small>
              </span>
            </label>
            <label className="expopt">
              <input type="checkbox" checked={saidas.mp4} disabled={ocupado} onChange={(e) => mudarSaida('mp4', e.target.checked)} />
              <span>
                <b>MP4 final</b>
                <small>O vídeo pronto, renderizado aqui no navegador (H.264). Pode levar alguns minutos.</small>
              </span>
            </label>
            <div className="csg expres">
              <span><b>{fmtDur(edDur)}</b>de vídeo</span>
              <span><b>{nIns}</b>inserts</span>
              <span><b>{motions.length}</b>motions</span>
            </div>
            {nYt > 0 && (
              <div className="tsub">
                {nYt} insert{nYt > 1 ? 's' : ''} do YouTube: entra{nYt > 1 ? 'm' : ''} no XML apontando para a pasta inserts, e o arquivo
                creditos_youtube.txt diz o que baixar. No MP4 não entra{nYt > 1 ? 'm' : ''}.
              </div>
            )}
            <div className="expacao">
              {prog && (
                <div className={'procbar mini' + (erro ? ' erro' : prog.pct >= 1 ? ' ok' : '')} role="status">
                  <div className="pbtxt">
                    <span>{erro ? 'Parou: ' + erro : prog.txt}</span>
                    <b>{Math.round(prog.pct * 100)}%</b>
                  </div>
                  <BarraViva pct={prog.pct * 100} tipo="local" estado={erro ? 'erro' : prog.pct >= 1 ? 'ok' : ocupado ? 'viva' : ''} />
                </div>
              )}
              {!prog && erro && <div className="expaviso" role="alert">{erro}</div>}
              <div className="expbts">
                <button type="button" className="btnp" id="exportar" disabled={!pode} onClick={exportar}>
                  {ocupado ? 'Exportando…' : 'Exportar'}
                </button>
                {ocupado && saidas.mp4 && (
                  <button type="button" onClick={() => (parar.current = true)}>
                    Cancelar
                  </button>
                )}
                {!pasta && suporta && <span className="tsub">Escolha a pasta do projeto para exportar.</span>}
              </div>
            </div>
          </section>
        </div>

        {res && <Resultado r={res} pasta={pasta!.name} />}

        <ParaPublicar />
        <PainelIA />
      </div>
    </EditorShell>
  )
}

/** 4. Para publicar: as funções de IA do depois (em breve); cada uma abre o painel com as opções. */
const PUBLICAR: IdSkill[] = ['reels', 'titulos', 'traducao']
function ParaPublicar() {
  return (
    <section className="card expcard exppub" aria-label="Para publicar">
      <div className="lab">
        4. Para publicar <span className="miniop">(em breve)</span>
      </div>
      <div className="exppubl">
        {PUBLICAR.map((id) => {
          const s = skillPorId(id)
          return (
            <button key={id} type="button" className="exppubi" onClick={() => abrirPainelIA(PUBLICAR, 'Para publicar', 'A IA prepara o vídeo para as redes', id)}>
              <span className="exppubico">
                <IconeSkill id={id} />
              </span>
              <span>
                <b>{s.nome}</b>
                <small>{s.desc}</small>
              </span>
              <em>em breve</em>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Resultado({ r, pasta }: { r: ResultadoExportacao; pasta: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!r.xml) return
    const u = URL.createObjectURL(new Blob([r.xml], { type: 'application/xml' }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [r.xml])
  return (
    <section className="card expfim" aria-label="Resultado da exportação">
      <div className="lab">Gravado na pasta "{pasta}"</div>
      <ul>
        {r.nomeXml && (
          <li>
            ✓ <b>{r.nomeXml}</b> — {r.nCortes} cortes, {r.nInserts} inserts, {r.nMotions} motions{r.nSons ? ', ' + r.nSons + ' efeitos sonoros' : ''}. Também foi para os Downloads.{' '}
            {url && (
              <a className="lnk" href={url} download={r.nomeXml}>
                ⬇ Baixar de novo
              </a>
            )}
          </li>
        )}
        {r.nomeMp4 && (
          <li>
            ✓ <b>{r.nomeMp4}</b> — o vídeo final.
          </li>
        )}
        {r.offline.length > 0 && (
          <li className="expwarn">
            Não achei na pasta: <b>{r.offline.join(', ')}</b>. Coloque o arquivo na pasta do projeto e exporte de novo, ou clique em "Localizar"
            quando o Premiere pedir.
          </li>
        )}
        {r.youtube.length > 0 && (
          <li>
            Trechos do YouTube para baixar (salve na pasta <b>inserts</b> com estes nomes; a lista também está em creditos_youtube.txt):
            <ul>
              {r.youtube.map((y) => (
                <li key={y.nome}>
                  <a className="lnk" href={y.link} target="_blank" rel="noreferrer noopener">
                    {y.link.replace('https://www.', '')}
                  </a>{' '}
                  de {fmtMin(y.inicio)} a {fmtMin(y.fim)} → <code>{y.nome}</code>
                </li>
              ))}
            </ul>
          </li>
        )}
        {r.avisos.map((a, i) => (
          <li key={i} className="expwarn">
            Aviso: {a}.
          </li>
        ))}
      </ul>
    </section>
  )
}
