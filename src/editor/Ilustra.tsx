// Ilustrações de traço dos blocos (roteiro, mídias), no estilo das do Tratamento de áudio. As cores vêm do CSS (ilustra.css) e
// do tipo do bloco (--pa e --pb): f = corpo cheio, a = contorno, b = o que chama a atenção, c = selo cheio, s = o sinal no selo.
import './ilustra.css'

interface Partes {
  f?: string
  a?: string
  b?: string
  c?: string
  s?: string
}

const FOLHA = 'M28 7h30l18 18v42a8 8 0 0 1-8 8H28a8 8 0 0 1-8-8V15a8 8 0 0 1 8-8z'
const DOBRA = 'M58 7v12a6 6 0 0 0 6 6h12'
const SELO = 'M61 63a13 13 0 1 0 26 0a13 13 0 1 0-26 0z'
const FOTO = 'M22 20h42a7 7 0 0 1 7 7v32a7 7 0 0 1-7 7H22a7 7 0 0 1-7-7V27a7 7 0 0 1 7-7z'
const PASTA = 'M19 18h15a8 8 0 0 1 6 2.8l3.5 4.2H71a7 7 0 0 1 7 7v27a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7V25a7 7 0 0 1 7-7z'
const LUPA = 'M20 37a22 22 0 1 0 44 0a22 22 0 1 0-44 0z'
const faixa = (x: number, y: number, w: number) => `M${x + 4} ${y}h${w - 8}a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-${w - 8}a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z`
const FAIXAS = faixa(10, 17, 26) + faixa(40, 17, 46) + faixa(20, 35, 44) + faixa(10, 53, 34) + faixa(48, 53, 28)
const FILME = 'M20 17h56a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V23a6 6 0 0 1 6-6z'

const DESENHOS = {
  // a comparação com o roteiro: a folha e o que muda nela
  faltou: { f: FOLHA, a: FOLHA + DOBRA + 'M31 34h22M31 60h18', b: 'M31 47h4M41 47h4M51 47h4M61 47h3', c: SELO, s: 'M68.5 63h11' },
  diverge: { f: FOLHA, a: FOLHA + DOBRA + 'M31 34h22M31 60h18', b: 'M31 47q4.2-6.5 8.4 0t8.4 0t8.4 0t8.4 0', c: SELO, s: 'M69 60h10M69 66h10M77.5 56.5l-7 13' },
  a_mais: { f: FOLHA, a: FOLHA + DOBRA + 'M31 34h22M31 47h33', b: 'M31 60h22', c: SELO, s: 'M68.5 63h11M74 57.5v11' },
  // soltar o arquivo do roteiro
  roteiro: { f: FOLHA, a: FOLHA + DOBRA, b: 'M48 62V38M37.5 48.5L48 38l10.5 10.5' },
  // o vídeo no Upload
  video: { f: FOTO, a: FOTO + 'M27 12h47a10 10 0 0 1 10 10v28', b: 'M36.5 33.5v19l16-9.5z', c: SELO, s: 'M74 69V57.5M68.8 62.7L74 57.5l5.2 5.2' },
  // Minhas mídias: enviar arquivos, pasta vazia e busca sem resultado
  midias: { f: FOTO, a: FOTO + 'M27 12h47a10 10 0 0 1 10 10v28M15.5 56L30 42l11 11 9-9 11 11', b: 'M35 32.5a4.5 4.5 0 1 0-9 0a4.5 4.5 0 1 0 9 0z', c: SELO, s: 'M74 69V57.5M68.8 62.7L74 57.5l5.2 5.2' },
  pasta: { f: PASTA, a: PASTA + 'M12 36h66', b: 'M28 47h22M28 55h14', c: SELO, s: 'M74 57v11.5M68.8 63.3l5.2 5.2 5.2-5.2' },
  busca: { f: LUPA, a: LUPA + 'M58 53l18 18', b: 'M33 37h18' },
  // Finalização: a capa (a pessoa e o texto), a sequência do XML (as faixas e a agulha) e o vídeo pronto
  capa: { f: FOTO, a: FOTO + 'M43 66c1-11 6-17 13.5-17S69 55 71 62M56.5 44a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13z', b: 'M24 31h17M24 40h11', c: SELO, s: 'M74 55.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z' },
  xml: { f: FAIXAS, a: FAIXAS, b: 'M52 9v65M47 7h10l-5 6z' },
  mp4: { f: FILME, a: FILME + 'M27 17v48M69 17v48M14 33h13M14 49h13M69 33h13M69 49h13', b: 'M42.5 32.5v17l14.5-8.5z' },
  // o vídeo já editado, que serve de modelo
  modelo: { f: FOTO, a: FOTO + 'M27 12h47a10 10 0 0 1 10 10v28M23 56.5h19M48 56.5h12', b: 'M36.5 27.5v19l16-9.5z', c: SELO, s: 'M74 55l2.1 5.9 5.9 2.1-5.9 2.1-2.1 5.9-2.1-5.9-5.9-2.1 5.9-2.1z' },
  legenda: { f: FILME, a: FILME, b: 'M25 44h17M49 44h22M33 54h30' },
} satisfies Record<string, Partes>

export type NomeIlustra = keyof typeof DESENHOS

export function Ilustra({ k }: { k: NomeIlustra }) {
  const p: Partes = DESENHOS[k]
  return (
    <svg className={'ilu i-' + k} viewBox="0 0 96 82" aria-hidden="true">
      {(['f', 'a', 'b', 'c', 's'] as const).map((n) => p[n] && <path key={n} className={n} d={p[n]} />)}
    </svg>
  )
}
