// Finalização: 1. a miniatura; 2. a pasta do projeto; 3. o que exportar (o XML para o Premiere e o DaVinci, com os motions em .mov
// e os sons, o MP4 renderizado no navegador e as legendas); 4. as funções para publicar. O vídeo bruto não sai do computador.
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { rowKeepDur } from '../core/trechos'
import { caminhoDaPasta, conferirCaminho, escolherPasta, limparCaminho, pastaSalva, temPastas, type CaminhoAchado } from '../exportar/pasta'
import { useTrechos } from './agora'
import { BotaoLocal } from './BotaoIA'
import { BotoesHistorico } from './BotoesHistorico'
import { Traco } from './ControleVoz'
import { EditorShell } from './EditorShell'
import { exportando, exportarTudo, limparExportacao, pararExportacao, useExporta } from './exportaEstado'
import { fmtDur } from './formato'
import { Ilustra } from './Ilustra'
import { MiniaturaIA } from './MiniaturaIA'
import { ParaPublicar } from './ParaPublicar'
import { PastaProjeto } from './PastaProjeto'
import { ResultadoExportacao } from './ResultadoExportacao'
import { SaidaLegendas, useModoLegenda } from './SaidaLegendas'
import { useEditor } from './store'
import { abrirIntro } from './VinhetaNaLinha'
import { mostrarVinheta, textoDeExemplo } from './vinhetas'
import './finalizacao.css'

const IC_EXPORTAR = 'M12 15V4.5M7.7 8.7L12 4.4l4.3 4.3M4.5 14v3.5A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5V14'
const IC_AVISO = 'M12 7v6M12 16.8v.2'

const SAIDAS = [
  { id: 'xml', nome: 'XML para o Premiere e o DaVinci', desc: 'A sequência editada, com cada coisa na sua faixa: cortes, abertura, mídias, motions, trilha e efeitos.' },
  { id: 'mp4', nome: 'MP4 final', desc: 'O vídeo pronto para publicar (H.264). Pode levar alguns minutos.' },
] as const
type Saidas = Record<(typeof SAIDAS)[number]['id'], boolean>

const PREF = 'edv-exp-saidas'
function lerSaidas(): Saidas {
  try {
    const v = JSON.parse(localStorage.getItem(PREF) || '')
    if (v && typeof v.xml === 'boolean' && typeof v.mp4 === 'boolean') return v
  } catch {
    /* padrão */
  }
  return { xml: true, mp4: true }
}

/** A abertura (ou o encerramento) ficou com um texto de exemplo: um clique leva até ele. */
function AvisoExemplo() {
  const vinhetas = useEditor((s) => s.vinhetas)
  const ir = useNavigate()
  return vinhetas.filter(textoDeExemplo).map((v) => (
    <p key={v.lado} className="expnota atencao">
      <Traco d={IC_AVISO} />
      <span>
        {v.lado === 'abre' ? 'A abertura' : 'O encerramento'} ainda está com o texto de exemplo <b>{textoDeExemplo(v)}</b>.{' '}
        <button
          type="button"
          className="vzlink"
          onClick={() => {
            ir('/inserts')
            abrirIntro(v.lado, 'visual')
            // (a prévia da etapa nasce logo depois)
            setTimeout(() => mostrarVinheta(v.lado), 400)
          }}
        >
          Trocar o texto
        </button>
      </span>
    </p>
  ))
}

export function Exportacao() {
  const pronto = useEditor((s) => s.pronto)
  const insertsOk = useEditor((s) => s.insertsOk)
  const motions = useEditor((s) => s.motions)
  const token = useEditor((s) => s.token)
  const { items, fontes, fps, edDur } = useTrechos()
  const [pasta, setPasta] = useState<FileSystemDirectoryHandle | null>(null)
  const [caminho, setCaminho] = useState('')
  const [como, setComo] = useState<CaminhoAchado['como']>('')
  const [saidas, setSaidas] = useState(lerSaidas)
  const legendas = useModoLegenda()
  const exp = useExporta()
  const suporta = temPastas()

  const usarPasta = async (h: FileSystemDirectoryHandle, vale = () => true) => {
    const a = await caminhoDaPasta(h)
    if (!vale()) return
    setPasta(h)
    setCaminho(a.c)
    setComo(a.como)
  }
  useEffect(() => {
    let vivo = true
    pastaSalva().then((h) => h && usarPasta(h, () => vivo))
    return () => {
      vivo = false
    }
  }, [])

  if (!pronto || !insertsOk) return <Navigate to="/editor" replace />

  // (uma fala pode ter uma mídia em cada camada)
  const midias = items
    .flatMap((i) => (i.type === 'row' && !i.cut && rowKeepDur(i, fontes, fps) > 0 ? Array.from({ length: CAMADAS_MAX }, (_, c) => insDe(i, c)) : []))
    .flatMap((v) => (v && v.kind !== 'ap' ? [v] : []))
  const nYt = midias.filter((v) => v.kind === 'yt').length
  const varios = nYt > 1
  // o andamento e o resultado são deste vídeo?
  const { prog, erro, res } = exp.token === token ? exp : { prog: null, erro: '', res: null }
  const ocupado = exportando(exp)
  const semCaminho = !!pasta && saidas.xml && !!conferirCaminho(limparCaminho(caminho), pasta.name)
  // o que falta para exportar
  const falta = !suporta
    ? 'Este navegador não grava arquivos numa pasta. Use o Google Chrome ou o Microsoft Edge no computador.'
    : !pasta
      ? 'Escolha a pasta do projeto para exportar'
      : !saidas.xml && !saidas.mp4
        ? 'Ligue o que você quer exportar'
        : semCaminho
          ? 'O XML precisa do caminho da pasta: confira ao lado'
          : ''

  const mudarSaida = (k: keyof Saidas) => {
    const n = { ...saidas, [k]: !saidas[k] }
    setSaidas(n)
    try {
      localStorage.setItem(PREF, JSON.stringify(n))
    } catch {
      /* sem localStorage */
    }
  }
  const trocarPasta = async () => {
    try {
      const h = await escolherPasta()
      if (!h) return
      await usarPasta(h)
      limparExportacao()
    } catch (e) {
      limparExportacao('Não deu para abrir a pasta: ' + ((e as Error).message || e))
    }
  }

  return (
    <EditorShell etapa="ex">
      <div className="upv expv">
        <div className="mhead">
          <div className="mhrow">
            <h1>Finalize o vídeo</h1>
            <div className="hstats">
              <span>
                <b>{midias.length}</b> {midias.length === 1 ? 'mídia' : 'mídias'}
              </span>
              <span>
                <b>{motions.length}</b> {motions.length === 1 ? 'motion' : 'motions'}
              </span>
              <span className="final">
                <b>{fmtDur(edDur)}</b> final
              </span>
            </div>
          </div>
          <BotoesHistorico />
        </div>

        <MiniaturaIA pasta={pasta} />

        <PastaProjeto
          pasta={pasta}
          caminho={caminho}
          como={como}
          comXml={saidas.xml}
          parado={!suporta || ocupado}
          escolher={trocarPasta}
          mudarCaminho={(c) => {
            setCaminho(c)
            setComo('')
          }}
        />

        <section className="bloco expsaidas pr-local" aria-label="O que exportar">
          <header className="blcab">
            <span className="blic" data-n="3" aria-hidden="true">
              <Traco d={IC_EXPORTAR} />
            </span>
            <div>
              <b>O que exportar</b>
              <small>Tudo é gerado no seu computador: o vídeo bruto não vai para nenhum servidor</small>
            </div>
          </header>
          <div className="expopcoes">
            {SAIDAS.map((s) => (
              <button key={s.id} type="button" role="switch" aria-checked={saidas[s.id]} className="expsaida" disabled={ocupado} onClick={() => mudarSaida(s.id)}>
                <Ilustra k={s.id} />
                <span>
                  <b>{s.nome}</b>
                  <small>{s.desc}</small>
                </span>
                <i className="vzchave" aria-hidden="true" />
              </button>
            ))}
            <SaidaLegendas modo={legendas} {...saidas} parado={ocupado} />
          </div>
          <AvisoExemplo />
          {nYt > 0 && (
            <p className="expnota">
              <Traco d={IC_AVISO} />
              <span>
                {nYt} {varios ? 'mídias' : 'mídia'} do YouTube: no XML, {varios ? 'elas apontam' : 'ela aponta'} para a pasta inserts, e o creditos_youtube.txt diz o
                que baixar. No MP4, {varios ? 'elas não entram' : 'ela não entra'}.
              </span>
            </p>
          )}
          <div className="expacao">
            <BotaoLocal id="exportar" d={IC_EXPORTAR} pct={ocupado ? (prog?.pct ?? 0) : null} off={!!falta} aoClicar={() => pasta && exportarTudo({ pasta, caminho: limparCaminho(caminho), ...saidas, legendas })}>
              {ocupado ? 'Exportando… ' + Math.round((prog?.pct ?? 0) * 100) + '%' : 'Exportar'}
            </BotaoLocal>
            {ocupado ? (
              <p role="status">
                {prog?.txt}
                <button type="button" className="vzlink" onClick={pararExportacao}>
                  Cancelar
                </button>
              </p>
            ) : erro ? (
              <p className="vzerro" role="alert">
                {erro}
              </p>
            ) : (
              <p>{falta || (res ? 'Exportado: o que foi gravado está logo abaixo' : 'Roda no seu computador, sem custo de IA')}</p>
            )}
          </div>
        </section>

        {res && exp.pasta && <ResultadoExportacao r={res} pasta={exp.pasta} />}

        <ParaPublicar />
      </div>
    </EditorShell>
  )
}
