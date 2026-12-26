// Upload, só para administradores: um vídeo de teste horizontal e um vertical, guardados neste navegador já transcritos e
// decupados, para abrir de novo sem gastar créditos. O "Salvar" de cada formato só vale com um vídeo pronto desse formato aberto.
import { useEffect, useState } from 'react'
import { ligarGrade } from './BotaoGrade'
import { Traco } from './ControleVoz'
import { fmtTamanho } from './formato'
import { ehVertical, useEditor } from './store'
import { apagarVideoTeste, FORMATOS_TESTE, resumosVideoTeste, salvarVideoTeste, usarVideoTeste, type FormatoTeste, type ResumoVideoTeste } from './videoTeste'

const IC_FRASCO = 'M9.5 3.5h5M10.5 3.5v5.3L5.6 17a2.4 2.4 0 0 0 2 3.6h8.8a2.4 2.4 0 0 0 2-3.6l-4.9-8.2V3.5M7.6 14h8.8'

export function VideosTeste() {
  const pronto = useEditor((s) => s.pronto)
  const vertical = useEditor((s) => ehVertical(s.fontes))
  const aberto: FormatoTeste | null = pronto ? (vertical ? 'vertical' : 'horizontal') : null
  const [resumos, setResumos] = useState<Record<FormatoTeste, ResumoVideoTeste | null>>({ horizontal: null, vertical: null })
  const [ocupado, setOcupado] = useState('')
  const [msg, setMsg] = useState<{ txt: string; erro?: boolean } | null>(null)

  const atualizar = () => resumosVideoTeste().then(setResumos)
  useEffect(() => {
    atualizar()
  }, [])

  const fazer = async (o: string, acao: () => Promise<unknown>, ok: string) => {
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
    <section className="bloco vteste" aria-label="Ferramentas de administrador">
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_FRASCO} />
        </span>
        <div>
          <b>Vídeos de teste</b>
          <small>Guarda neste navegador um vídeo já processado de cada formato. “Usar” abre ele pronto, sem gastar créditos. Só administradores veem este bloco.</small>
        </div>
      </header>
      <div className="vteste-lista">
        {FORMATOS_TESTE.map((f) => {
          const r = resumos[f]
          const nome = f === 'vertical' ? 'Vertical' : 'Horizontal'
          const podeSalvar = aberto === f
          return (
            <div key={f} className={'vteste-linha' + (podeSalvar ? ' atual' : '')}>
              <span className={'vteste-fmt ' + f} aria-hidden="true" />
              <div className="vteste-info">
                <b>{nome}</b>
                <small>{r ? r.nome + ' · ' + fmtTamanho(r.tamanho) + ' · ' + new Date(r.salvoEm).toLocaleString('pt-BR') : 'Nenhum salvo'}</small>
              </div>
              <div className="vteste-acoes">
                <button
                  type="button"
                  className="mebt"
                  disabled={!podeSalvar || !!ocupado}
                  title={podeSalvar ? (r ? 'Substitui o vídeo de teste ' + f + ' salvo' : 'Salva o vídeo aberto como teste ' + f) : 'Processe um vídeo ' + f + ' para poder salvar'}
                  onClick={() => fazer('salvar' + f, () => salvarVideoTeste(f), 'Vídeo de teste ' + f + ' salvo.')}
                >
                  {ocupado === 'salvar' + f ? 'Salvando…' : 'Salvar'}
                </button>
                <button
                  type="button"
                  className="mebt cheio"
                  disabled={!r || !!ocupado}
                  onClick={async () => {
                    // fica no Upload, já pronto: o avanço é pelo "Ir para a sessão Decupagem", como num envio normal
                    if (await fazer('usar' + f, () => usarVideoTeste(f), '')) {
                      ligarGrade()
                      document.querySelector('.upv')?.scrollTo({ top: 0, behavior: 'smooth' })
                    }
                  }}
                >
                  {ocupado === 'usar' + f ? 'Abrindo…' : 'Usar'}
                </button>
                {r && (
                  <button type="button" className="mebt tira" disabled={!!ocupado} aria-label={'Remover o vídeo de teste ' + f} title={'Remover o vídeo de teste ' + f} onClick={() => fazer('apagar' + f, () => apagarVideoTeste(f), 'Vídeo de teste ' + f + ' removido.')}>
                    <Traco d="M5 7h14M10 7V5.4A1.4 1.4 0 0 1 11.4 4h1.2A1.4 1.4 0 0 1 14 5.4V7M7 7l.7 11.2A1.9 1.9 0 0 0 9.6 20h4.8a1.9 1.9 0 0 0 1.9-1.8L17 7" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {msg?.txt && <p className={msg.erro ? 'vzerro' : 'vteste-ok'}>{msg.txt}</p>}
    </section>
  )
}
