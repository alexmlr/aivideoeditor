// O cartão "Criar do zero", ao lado do "Criar com Zivo IA" nas galerias de templates: a pessoa monta o motion dela, peça por peça (Estudio.tsx). É azul
// porque nada vai para a IA.
import './cartaoZero.css'

/** Um quadro escolhido, com as alças, e as peças em volta dele. */
const Desenho = () => (
  <svg viewBox="0 0 160 100" aria-hidden="true">
    <circle className="zbola" cx="41" cy="67" r="17" />
    <path className="zestrela" d="M121 11l4.7 9.6 10.6 1.5-7.7 7.4 1.9 10.5-9.5-5-9.4 5 1.8-10.5-7.7-7.4 10.6-1.5z" />
    <g className="zquadro">
      <path className="zfio" d="M45 28H115V72H45Z" />
      <text x="80" y="61" textAnchor="middle">
        Aa
      </text>
      {[[45, 28], [115, 28], [45, 72], [115, 72]].map(([x, y]) => (
        <circle key={x + '-' + y} className="zalca" cx={x} cy={y} r="3.6" />
      ))}
      <path className="zseta" d="M115 72l4.6 16 3.3-6.2 6.7-2.2z" />
    </g>
  </svg>
)

export const CartaoZero = ({ aoClicar, dica = 'Monte o motion do seu jeito, com textos, formas e imagens. Ele vira um template seu.' }: { aoClicar: () => void; dica?: string }) => (
  <button type="button" className="mekit mekzero pr-local" title={dica} onClick={aoClicar}>
    <Desenho />
    <span>
      <b>Criar do zero</b>
    </span>
  </button>
)
