// As palavras que o próprio template escreve ("Seguir", "PLAY", "Nº 1234"): cada uma é um campo. Vazia, ela sai do desenho; a setinha traz a de volta.
import type { CampoTexto } from '../core/trocaTexto'
import { Traco } from './ControleVoz'
import './textoNaPrevia.css'

export const IC_DESFAZ = 'M8.5 5L4.5 9l4 4M5 9h9a5.5 5.5 0 0 1 0 11h-3'

export function OutrosTextos({ campos, mudar }: { campos: CampoTexto[]; mudar: (c: CampoTexto, v: string) => void }) {
  const xs = campos.filter((c) => c.doDesenho)
  if (!xs.length) return null
  return (
    <div className="txoutros" role="group" aria-label="Outros textos do template">
      <span>Outros textos do template</span>
      <div>
        {xs.map((c) => {
          const mudou = c.valor !== c.padrao
          return (
            <label key={c.id} className={mudou ? 'mudou' : undefined}>
              <input type="text" value={c.valor} maxLength={c.max ?? 40} placeholder="sem texto" aria-label={'No lugar de ' + c.padrao} onChange={(e) => mudar(c, e.target.value)} />
              {mudou && (
                <button type="button" title={'Voltar para “' + c.padrao + '”'} aria-label={'Voltar para ' + c.padrao} onClick={() => mudar(c, c.padrao!)}>
                  <Traco d={IC_DESFAZ} />
                </button>
              )}
            </label>
          )
        })}
      </div>
    </div>
  )
}
