// As mídias da pessoa em "Editar o vídeo todo com Zivo IA": ela marca as que entram no vídeo, uma a uma ou uma pasta inteira, ou envia outras dali
// mesmo. São as de Minhas mídias (pool.ts), que ficam neste computador.
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { ACCEPT_MIDIAS } from '../media/converter'
import { Traco } from './ControleVoz'
import { minhasAgora } from './conversaIA'
import { PASTA_IA } from './geracaoIA'
import { IC_CERTO } from './iconesEdicao'
import { Ilustra } from './Ilustra'
import { MiniaturaMidia, SeloTipo } from './MiniaturaMidia'
import { Pasta } from './Pasta'
import { enviarPasta, soltarNoPool } from './pastasPool'
import { Lupa } from './PecasMeio'
import { carregarPool, enviarParaPool, midiasDaPasta, usePool, type MidiaPool } from './pool'
import './pool.css'
import './minhasMidias.css'

const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_ENVIAR = 'M12 15.5V4.5M7.5 8.8L12 4.3l4.5 4.5M4 15.5v2.3A2.2 2.2 0 0 0 6.2 20h11.6a2.2 2.2 0 0 0 2.2-2.2v-2.3'
const IC_PASTA = 'M3.5 8A2.5 2.5 0 0 1 6 5.5h3.2a2 2 0 0 1 1.5.7L12.2 8H18a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5zM12 16v-5M9.8 13L12 10.8l2.2 2.2'
const quantas = (n: number) => n + (n === 1 ? ' mídia' : ' mídias')
/** "parte 2" antes de "parte 10": é a ordem em que as gravações entram. */
const porNome = (a: MidiaPool, b: MidiaPool) => a.nome.localeCompare(b.nome, undefined, { numeric: true })

/** oque = o que ela precisa trazer para este tipo de vídeo. numerar = a ordem importa (as gravações entram uma depois da outra). */
export function MinhasMidias({ ids, mudar, numerar, oque = '' }: { ids: string[]; mudar: (ids: string[]) => void; numerar: boolean; oque?: string }) {
  const { carregado, midias, pastas, enviando, convertendo, erro } = usePool()
  const [aberta, setAberta] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [solta, setSolta] = useState(false)
  const arquivos = useRef<HTMLInputElement>(null)
  const pasta = useRef<HTMLInputElement>(null)
  useEffect(() => void carregarPool(), [])
  // (as que ela apagou de Minhas mídias depois de marcar)
  const sumiram = carregado && ids.some((id) => !midias.some((m) => m.id === id))
  useEffect(() => {
    if (sumiram) mudar(ids.filter((id) => midias.some((m) => m.id === id)))
  }, [sumiram]) // oxlint-disable-line react-hooks/exhaustive-deps

  const atual = pastas.find((p) => p.id === aberta) ?? null
  const q = busca.trim().toLowerCase()
  const subpastas = pastas.filter((p) => (q ? p.nome.toLowerCase().includes(q) : (p.pai ?? null) === (atual?.id ?? null)))
  const lista = midias.filter((m) => (q ? m.nome.toLowerCase().includes(q) : (m.pasta ?? null) === (atual?.id ?? null))).sort(porNome)
  const emOrdem = (xs: string[]) => midias.filter((m) => xs.includes(m.id)).sort(porNome).map((m) => m.id)
  const daqui = [...new Set([...subpastas.flatMap((p) => midiasDaPasta(p.id)), ...lista.map((m) => m.id)])]
  const tem = (xs: string[]) => xs.filter((id) => ids.includes(id)).length
  /** Põe todas ou, se todas já estavam, tira. */
  const alternar = (xs: string[]) => mudar(tem(xs) === xs.length ? ids.filter((id) => !xs.includes(id)) : [...ids, ...emOrdem(xs.filter((id) => !ids.includes(id)))])
  /** O que foi enviado daqui já entra marcado. */
  const enviar = async (envio: () => Promise<unknown>) => {
    const antes = new Set(usePool.getState().midias.map((m) => m.id))
    await envio()
    const novas = usePool.getState().midias.filter((m) => !antes.has(m.id))
    if (novas.length) mudar([...minhasAgora(), ...novas.sort(porNome).map((m) => m.id)])
  }
  const arrasta = (on: boolean) => (e: DragEvent) => {
    if (![...e.dataTransfer.types].includes('Files')) return
    e.preventDefault()
    setSolta(on)
  }
  const vazio = carregado && !midias.length && !pastas.length && !enviando
  const botoes = (
    <>
      <button type="button" className={'mebt' + (vazio ? ' cheio' : '')} onClick={() => arquivos.current?.click()}>
        <Traco d={IC_ENVIAR} />
        Enviar arquivos
      </button>
      <button type="button" className="mebt" onClick={() => pasta.current?.click()}>
        <Traco d={IC_PASTA} />
        Enviar uma pasta
      </button>
    </>
  )
  return (
    <section
      className={'minhas pr-local' + (solta ? ' solta' : '')}
      aria-label="Minhas mídias"
      onDragOver={arrasta(true)}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setSolta(false)}
      onDrop={(e) => {
        arrasta(false)(e)
        // (o navegador só entrega as pastas dentro do evento)
        void enviar(() => soltarNoPool(e.dataTransfer, atual?.id ?? null))
      }}
    >
      {vazio ? (
        <div className="mmvazio">
          <Ilustra k="midias" />
          <b>{oque ? 'Traga ' + oque : 'Traga as suas fotos e gravações'}</b>
          <small>Arraste arquivos ou uma pasta inteira para cá. Nada sai do seu computador.</small>
          <div>{botoes}</div>
        </div>
      ) : (
        <>
          <header>
            {(atual || q) && (
              <button type="button" className="mekvolta" aria-label="Voltar" title="Voltar" onClick={() => (setBusca(''), !q && setAberta(atual?.pai ?? null))}>
                <Traco d={IC_VOLTA} />
              </button>
            )}
            <b title={atual?.nome}>{q ? 'Busca' : (atual?.nome ?? 'Minhas mídias')}</b>
            {daqui.length > 0 && (
              <button type="button" className="mmtudo" aria-pressed={tem(daqui) === daqui.length} onClick={() => alternar(daqui)}>
                {tem(daqui) === daqui.length ? 'Tirar todas' : 'Selecionar tudo'}
              </button>
            )}
            <span />
            <Lupa rotulo="Buscar em Minhas mídias" valor={busca} mudar={setBusca} />
            {botoes}
          </header>
          {erro && <p role="alert">{erro}</p>}
          {subpastas.length > 0 && (
            <div className="mmpastas">
              {subpastas.map((p) => {
                const dentro = midiasDaPasta(p.id)
                const n = tem(dentro)
                const todas = n > 0 && n === dentro.length
                const fotos = dentro.flatMap((id) => midias.find((m) => m.id === id)?.thumb || []).slice(0, 3).reverse()
                return (
                  <div key={p.id} className={'mmpasta ppasta' + (n ? ' on' : '')}>
                    <button type="button" title={'Abrir ' + p.nome} onClick={() => (setBusca(''), setAberta(p.id))}>
                      <Pasta fotos={fotos} ia={!p.pai && p.nome === PASTA_IA} />
                      <span>
                        <b>{p.nome}</b>
                        <small>{dentro.length ? quantas(dentro.length) : 'Vazia'}</small>
                      </span>
                    </button>
                    {dentro.length > 0 && (
                      <button type="button" className={'mmtoda' + (n ? ' on' : '')} aria-pressed={todas} title={todas ? 'Tirar a pasta' : 'Usar a pasta inteira'} onClick={() => alternar(dentro)}>
                        {todas && <Traco d={IC_CERTO} />}
                        {todas ? 'Pasta toda' : n ? n + ' de ' + dentro.length : 'Usar a pasta'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          <div className="mmgrade">
            {enviando > 0 && (
              <div className="mmid" aria-live="polite">
                <span className="mmfoto anelvivo">{convertendo?.p == null ? 'Lendo…' : Math.round(convertendo.p * 100) + '%'}</span>
                <b>{convertendo?.nome ?? quantas(enviando)}</b>
              </div>
            )}
            {lista.map((m) => {
              const pos = ids.indexOf(m.id)
              return (
                <button key={m.id} type="button" role="checkbox" aria-checked={pos >= 0} className="mmid" title={m.nome} onClick={() => alternar([m.id])}>
                  <span className="mmfoto">
                    {m.thumb && <MiniaturaMidia src={m.thumb} w={m.w} h={m.h} />}
                    <SeloTipo video={m.video} dur={m.dur} curto />
                    <i>{pos < 0 ? null : numerar ? pos + 1 : <Traco d={IC_CERTO} />}</i>
                  </span>
                  <b>{m.nome}</b>
                </button>
              )
            })}
          </div>
          {carregado && !lista.length && !subpastas.length && !enviando && <p className="mmnada">{q ? 'Nada com “' + busca.trim() + '”' : 'Esta pasta está vazia'}</p>}
          {!q && (
            <div className="mmmarca" aria-hidden="true">
              <Traco d={IC_ENVIAR} />
              Arraste arquivos ou pastas para cá
            </div>
          )}
        </>
      )}
      {solta && (
        <div className="mmsolta" aria-hidden="true">
          <Traco d={IC_ENVIAR} />
          Solte para usar no vídeo
        </div>
      )}
      <input
        ref={arquivos}
        type="file"
        accept={ACCEPT_MIDIAS}
        multiple
        hidden
        onChange={(e) => {
          const fs = [...(e.target.files ?? [])]
          e.target.value = ''
          void enviar(() => enviarParaPool(fs, atual?.id ?? null))
        }}
      />
      <input
        ref={(el) => {
          pasta.current = el
          el?.setAttribute('webkitdirectory', '')
        }}
        type="file"
        hidden
        onChange={(e) => {
          const fs = [...(e.target.files ?? [])]
          e.target.value = ''
          void enviar(() => enviarPasta(fs, atual?.id ?? null))
        }}
      />
    </section>
  )
}
