// O desenho de um controle do Tratamento de áudio, no cartão dele: à esquerda do valor, a voz tratada; à direita, com o
// defeito. A divisão anda com o controle (--n), só por CSS.
import type { ControleAudio } from '../core/audio/ajustes'
import { ALT, DESENHOS, LARG, type Cena } from './desenhosVoz'

/** Uma tinta que some nas duas pontas do desenho, para a voz não acabar de repente na borda do cartão. Fica no degradê do
 *  traço porque máscara e brilho (filtros) pesam a cada quadro do arrasto. A cor vem do CSS, pela classe. */
export function Tinta({ id, larg = LARG }: { id: string; larg?: number }) {
  return (
    <linearGradient id={id} className={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={larg} y2="0">
      <stop stopOpacity="0" />
      <stop offset=".12" />
      <stop offset=".88" />
      <stop offset="1" stopOpacity="0" />
    </linearGradient>
  )
}

/** As tintas de todos os cartões (os do painel e os da janela do trecho), num lugar só. */
export function Tintas() {
  return (
    <svg className="vztintas" width="0" height="0" aria-hidden="true">
      {['vzt-voz', 'vzt-limpa', 'vzt-medio', 'vzt-ruim', 'vzt-trecho'].map((id) => (
        <Tinta key={id} id={id} />
      ))}
    </svg>
  )
}

function Camada({ nome, cena }: { nome: 'antes' | 'depois'; cena: Cena }) {
  return (
    <svg className={nome} viewBox={`0 0 ${LARG} ${ALT}`} preserveAspectRatio="none">
      {cena.g && <path className="g" d={cena.g} />}
      {nome === 'depois' && <path className="luz" d={cena.v} />}
      <path className="v" d={cena.v} />
      {cena.t && <path className="t" d={cena.t} />}
      {cena.s2 && <path className="s2" d={cena.s2} />}
      {cena.s && <path className="s" d={cena.s} />}
    </svg>
  )
}

export function DesenhoVoz({ k }: { k: ControleAudio | 'centro' }) {
  const d = DESENHOS[k]
  return (
    <i className={'vzdes d-' + k} aria-hidden="true">
      <Camada nome="antes" cena={d.antes} />
      <Camada nome="depois" cena={d.depois} />
    </i>
  )
}
