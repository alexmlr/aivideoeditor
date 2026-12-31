// Os textos de um motion, um campo para cada: no editor dele e nos ajustes de um vídeo curto.
import { camposDe, moUmaPalavra, type Campos, type TplId } from '../core/motion'

export function CamposMotion({ tpl, campos, mudar }: { tpl: TplId; campos: Campos; mudar: (k: string, v: string) => void }) {
  return (
    <div className="mecampos">
      {camposDe(tpl, campos).map(([k, lab, multi]) => (
        <label key={k} className={'mecampo' + (multi ? ' largo' : '')}>
          <span>{lab}</span>
          {multi ? (
            <textarea className="mtexto" rows={4} value={campos[k] || ''} onChange={(e) => mudar(k, e.target.value)} />
          ) : tpl === 'let' && k === 'texto' ? (
            // Lettering: uma palavra só — não deixa digitar espaço e, ao colar várias, fica a palavra-chave
            <input
              type="text"
              placeholder="uma palavra"
              value={campos[k] || ''}
              onKeyDown={(e) => e.key === ' ' && e.preventDefault()}
              onChange={(e) => {
                const v = e.target.value
                mudar(k, /\s/.test(v.trim()) ? moUmaPalavra(v) : v.replace(/\s/g, ''))
              }}
            />
          ) : (
            // uma linha só (Enter não quebra), mas a caixa cresce quando o texto é longo
            <textarea className="mtexto um" rows={1} value={campos[k] || ''} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} onChange={(e) => mudar(k, e.target.value.replace(/\s*\n\s*/g, ' '))} />
          )}
        </label>
      ))}
    </div>
  )
}
