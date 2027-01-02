// O texto que vai escrito na miniatura: o que mais pesa no clique. Ele abre a coluna, em destaque, e, se a pessoa pede a miniatura sem
// escrever nada, nada vai para a IA: uma janela avisa e já traz o campo.
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { Preco } from './Creditos'
import type { Estimativa } from './estimativaIA'
import type { FormatoMini } from './miniatura'
import './publicacao.css'

const IC_TEXTO = 'M5 7.5V5h14v2.5M12 5v14M9 19h6'
const contar = (t: string) => t.trim().split(/\s+/).filter(Boolean).length

interface PropsTexto {
  valor: string
  mudar: (t: string) => void
  /** Os textos que a Zivo IA sugeriu em "Títulos e capítulos". */
  ideias?: string[]
  /** Já entra pronto para escrever. */
  foco?: boolean
}
export function TextoDaMiniatura({ valor, mudar, ideias, foco }: PropsTexto) {
  const n = contar(valor)
  return (
    <div className={'jptexto pr-api' + (n ? '' : ' anelvivo')}>
      <label>
        <span>
          <i aria-hidden="true">
            <Traco d={IC_TEXTO} />
          </i>
          <b>Texto da miniatura</b>
          <small className={n > 8 ? 'muito' : undefined}>{n ? n + (n === 1 ? ' palavra' : ' palavras') + (n > 8 ? ': tente encurtar' : '') : 'Curto chama mais'}</small>
        </span>
        <textarea
          rows={2}
          maxLength={120}
          autoFocus={foco}
          value={valor}
          placeholder="Escreva aqui. Ex.: 3 erros que travam o seu canal"
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          onChange={(e) => mudar(e.target.value.replace(/\s*\n\s*/g, ' '))}
        />
      </label>
      {!!ideias?.length && (
        <div className="jpideias" role="group" aria-label="Ideias da Zivo IA">
          {ideias.map((t) => (
            <button key={t} type="button" aria-pressed={valor === t} title="Usar este texto" onClick={() => mudar(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface PropsAviso extends Omit<PropsTexto, 'foco'> {
  formato: FormatoMini
  /** O quadro do vídeo que vai com o pedido. */
  quadro?: string
  /** O preço de criar uma. */
  est: Estimativa
  fechar: () => void
  criar: () => void
}
/** O aviso de que falta o texto. Fechar não gasta nada; "Criar sem texto" é para quem quer mesmo assim. */
export function AvisoSemTexto({ formato, quadro, est, fechar, criar, ...campo }: PropsAviso) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    d.querySelector('textarea')?.focus()
  }, [])
  const texto = campo.valor.trim()
  return createPortal(
    <dialog ref={ref} className="trfoco rotfoco" aria-label="Falta o texto da miniatura" onCancel={aoCancelar(fechar)} onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="trjan rotjan jpfalta pr-api">
        <header className="trtopo">
          <span className="blic aviso" aria-hidden="true">
            <Traco d="M12 8.2v5M12 16.6v.2M10.3 4.6 3.2 17a2 2 0 0 0 1.7 3h14.2a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0z" />
          </span>
          <div>
            <b>Falta o texto da miniatura</b>
            <span>Nada foi enviado para a Zivo IA ainda.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="jpfcorpo">
          <figure className={formato === '9:16' ? 'em-pe' : undefined} aria-hidden="true">
            {quadro && <img src={quadro} alt="" />}
            <span className={texto ? 'tem' : undefined}>{texto || 'Seu texto aqui'}</span>
          </figure>
          <div>
            <p>É o texto que faz a pessoa parar e clicar. Escreva uma frase curta, de até 8 palavras.</p>
            <TextoDaMiniatura {...campo} foco />
          </div>
        </div>
        <footer>
          {!texto && (
            <button type="button" className="vzlink" title="A Zivo IA cria a miniatura só com a imagem" onClick={criar}>
              Criar sem texto
              <Preco est={est} />
            </button>
          )}
          <div>
            <BotaoIA pct={null} off={!texto} est={est} aoClicar={criar}>
              Criar com este texto
            </BotaoIA>
          </div>
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}
