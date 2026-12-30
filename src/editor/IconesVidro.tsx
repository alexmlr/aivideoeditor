// Os ícones das etapas, de "Editar o vídeo todo" e de "Prepare a publicação": uma forma colorida e, na frente, uma placa de vidro que desfoca o que está atrás.
// Cada um é só o desenho das duas camadas e o traço por cima; as cores do vidro mudam com o tema. Ele enche a caixa em que estiver.
import { useId, type CSSProperties, type ReactNode } from 'react'
import './iconesVidro.css'

/** Um retângulo de cantos redondos. */
const placa = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`
/** Uma estrela de quatro pontas. */
const estrela = (x: number, y: number, r: number) => {
  const c = r * 0.16
  return `M${x} ${y - r}C${x + c} ${y - c * 2} ${x + c * 2} ${y - c} ${x + r} ${y}C${x + c * 2} ${y + c} ${x + c} ${y + c * 2} ${x} ${y + r}C${x - c} ${y + c * 2} ${x - c * 2} ${y + c} ${x - r} ${y}C${x - c * 2} ${y - c} ${x - c} ${y - c * 2} ${x} ${y - r}z`
}
/** Uma estrela de cinco pontas. */
const nota = (x: number, y: number, r: number) =>
  'M' + Array.from({ length: 10 }, (_, i) => { const [a, q] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.46 : r]; return (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1) }).join('L') + 'z'
const CORACAO = 'M43 41C31.5 32.5 26 27 26 19.5A9.8 9.8 0 0 1 43 12.6A9.8 9.8 0 0 1 60 19.5C60 27 54.5 32.5 43 41z'
const TOCA = (x: number, y: number, r: number) => `M${x - r * 0.62} ${y - r}L${x + r} ${y}L${x - r * 0.62} ${y + r}z`

interface Vidro {
  /** As duas cores da forma de trás. */
  cores: [string, string]
  fundo: ReactNode
  /** A placa de vidro. */
  frente: string
  /** Por cima do vidro: as linhas (stroke) e o que é cheio (classe "c"). */
  traco: ReactNode
}
const cheio = (d: string) => <path className="c" d={d} />

const MARCA: [string, string] = ['#a86bff', '#2f7bff']
const DESENHOS = {
  ia: { cores: ['#c25cff', '#2f7bff'], fundo: <path d={estrela(41, 23, 22)} />, frente: placa(6, 22, 36, 36, 12), traco: cheio(estrela(24, 40, 11)) },
  // os tipos de vídeo
  redes: {
    cores: ['#ff6aa8', '#8b3dff'], fundo: <path d={CORACAO} />, frente: placa(8, 7, 31, 50, 9.5),
    traco: (
      <>
        <path d="M20 14h7" />
        {cheio(TOCA(22.5, 33, 7))}
      </>
    ),
  },
  youtube: {
    cores: ['#ff8a4c', '#e5247a'], fundo: <circle cx="45" cy="21" r="16" />, frente: placa(5, 17, 48, 37, 11), traco: cheio(TOCA(28, 35.5, 8.5)),
  },
  vlog: {
    cores: ['#5cc8ff', '#22c7a0'], fundo: <circle cx="46" cy="18.5" r="14.5" />,
    frente: 'M17.5 21.5l2.4-3.9a4.6 4.6 0 0 1 3.9-2.1h7.4a4.6 4.6 0 0 1 3.9 2.1l2.4 3.9H42a9.5 9.5 0 0 1 9.5 9.5v16.5A9.5 9.5 0 0 1 42 57H13.5A9.5 9.5 0 0 1 4 47.5V31a9.5 9.5 0 0 1 9.5-9.5z',
    traco: (
      <>
        <circle cx="27.5" cy="38.5" r="8.6" />
        <circle className="c" cx="27.5" cy="38.5" r="3" />
        <circle className="c" cx="43.5" cy="29.5" r="1.9" />
      </>
    ),
  },
  gameplay: {
    cores: ['#c8f03c', '#16b06a'], fundo: <path d="M33 7h7v5h6V7h7v5h5v9h-5v5h-5v5h-5v5h-3v-5h-5v-5h-5v-5h-5v-9h5z" strokeWidth="2.4" />,
    frente: 'M18 24.5h22A13 13 0 0 1 52.8 35.2L55 47a7.2 7.2 0 0 1-12.7 5.7L37.6 46.5H20.4l-4.7 6.2A7.2 7.2 0 0 1 3 47l2.2-11.8A13 13 0 0 1 18 24.5z',
    traco: (
      <>
        <path d="M18.5 31v8M14.5 35h8" />
        <circle className="c" cx="37" cy="38" r="2.7" />
        <circle className="c" cx="43" cy="32.5" r="2.7" />
      </>
    ),
  },
  tutorial: {
    cores: ['#a08bff', '#5a3df0'], fundo: <circle cx="45" cy="20" r="15.5" />, frente: placa(4, 15, 49, 41, 10),
    traco: (
      <>
        <path d="M4.5 27h48" />
        <circle className="c" cx="12.5" cy="21" r="1.9" />
        <circle className="c" cx="19" cy="21" r="1.9" />
        {cheio('M23.5 32.5l16.4 6.5-6.8 2.7-2.9 6.9z')}
      </>
    ),
  },
  review: {
    cores: ['#ffd84a', '#ff9417'], fundo: <path d={nota(43, 21, 18.5)} strokeWidth="3" />, frente: placa(5, 23, 45, 34, 10.5),
    traco: <path d="M12.8 34.6l2.9 3 5.2-5.8M27.5 35H41M13.6 44.4l6.2 6.2M19.8 44.4l-6.2 6.2M27.5 47.5h8.5" />,
  },
  aula: {
    cores: ['#45d0ff', '#3a5cff'],
    fundo: (
      <>
        <path d="M37 7l22 9.5-22 9.5L15 16.5z" strokeWidth="5" />
        <path d="M57 18v13" fill="none" strokeWidth="3.6" />
      </>
    ),
    frente: placa(6, 22, 42, 34, 10), traco: <path d="M16 33.5h13M16 41h22M16 48h9" />,
  },
  vendas: {
    cores: ['#ffc23a', '#ff5470'], fundo: <circle cx="44" cy="20" r="15.5" />,
    frente: 'M13.5 23h31a4 4 0 0 1 4 3.7l2 25.6a5 5 0 0 1-5 5.4h-33a5 5 0 0 1-5-5.4l2-25.6a4 4 0 0 1 4-3.7z',
    traco: <path d="M20.5 33v-4.5a8.5 8.5 0 0 1 17 0V33" />,
  },
  institucional: {
    cores: ['#7fa2ff', '#4438dc'], fundo: <path d={placa(30, 6, 27, 46, 7)} />, frente: placa(7, 19, 33, 39, 9),
    traco: <path d="M16.5 30h3.5M27 30h3.5M16.5 38.5h3.5M27 38.5h3.5M20 55.8v-6.8h7v6.8" />,
  },
  podcast: {
    cores: ['#d07bff', '#5a35e8'],
    fundo: (
      <>
        <circle cx="43" cy="19" r="14" />
        <path d="M10 31a18.5 18.5 0 0 0 37 0M28.5 50v7M20 57.5h17" fill="none" strokeWidth="4" />
      </>
    ),
    frente: placa(17, 8, 23, 34, 11.5), traco: <path d="M24.5 21h8M24.5 28h8" />,
  },
  historia: {
    cores: ['#ff8f7a', '#d13bb5'], fundo: <path d={CORACAO} />,
    frente: 'M15 22h25a10 10 0 0 1 10 10v9a10 10 0 0 1-10 10H28.5L18.5 58.5V51H15A10 10 0 0 1 5 41v-9a10 10 0 0 1 10-10z', traco: <path d="M16 33h23M16 41h14" />,
  },
  noticia: {
    cores: ['#37e0bf', '#1c74fd'], fundo: <circle cx="43" cy="21" r="17" />, frente: placa(6, 15, 41, 42, 9),
    traco: (
      <>
        <path d="M15 26h23M32 36h6M32 43h6M15 50h23" />
        {cheio(placa(15, 33.5, 11, 11, 2.5))}
      </>
    ),
  },
  // as escolhas
  estilo: {
    cores: MARCA, fundo: <path d={placa(25, 7, 32, 32, 10)} transform="rotate(10 41 23)" />, frente: placa(6, 19, 38, 38, 11),
    traco: (
      <>
        <path d="M15 32h20M15 44h20" />
        <circle className="c" cx="28.5" cy="32" r="4.2" />
        <circle className="c" cx="20.5" cy="44" r="4.2" />
      </>
    ),
  },
  trilha: {
    cores: MARCA, fundo: <circle cx="42" cy="22" r="17" />, frente: placa(6, 17, 39, 40, 11),
    traco: (
      <>
        <path d="M21 46.5V29.5l13-3v17" />
        <circle className="c" cx="17.7" cy="46.5" r="4" />
        <circle className="c" cx="30.7" cy="43.5" r="4" />
      </>
    ),
  },
  motions: {
    cores: MARCA, fundo: <path d={estrela(44, 20, 18)} strokeWidth="3" />, frente: placa(5, 19, 46, 37, 11),
    traco: <path d="M15 30.5h13M21.5 30.5V46M35 46v-5M41 46v-10" />,
  },
  legendas: { cores: MARCA, fundo: <circle cx="45" cy="20" r="14.5" />, frente: placa(4, 18, 50, 37, 11), traco: <path d="M13.5 45h11M31 45h14M13.5 36.5h18" /> },
  midias: {
    cores: MARCA, fundo: <circle cx="46" cy="18" r="14" />, frente: placa(5, 14, 46, 42, 11),
    traco: (
      <>
        <path d="M11.5 48l11.5-12.5 7.5 7.5 5.5-5.5L45 48" />
        <circle className="c" cx="19" cy="26.5" r="4" />
      </>
    ),
  },
  // de onde elas vêm
  minhas: {
    cores: ['#6fd0ff', '#1c74fd'], fundo: <path d={placa(25, 5, 32, 28, 8)} transform="rotate(8 41 19)" />,
    frente: 'M12.5 19.5h9.9a5 5 0 0 1 3.7 1.6l3.4 3.9H44a7.5 7.5 0 0 1 7.5 7.5V50a7.5 7.5 0 0 1-7.5 7.5H12.5A7.5 7.5 0 0 1 5 50V27a7.5 7.5 0 0 1 7.5-7.5z',
    traco: <path d="M19 42.5l6.4 6.2 13-13.4" />,
  },
  duas: {
    cores: MARCA, fundo: <path d={estrela(44, 20, 18.5)} strokeWidth="3" />,
    frente: 'M12.5 19.5h9.9a5 5 0 0 1 3.7 1.6l3.4 3.9H44a7.5 7.5 0 0 1 7.5 7.5V50a7.5 7.5 0 0 1-7.5 7.5H12.5A7.5 7.5 0 0 1 5 50V27a7.5 7.5 0 0 1 7.5-7.5z',
    traco: <path d="M28 34.5V49M20.8 41.8h14.5" />,
  },
  // as etapas do editor, na lateral
  etUpload: {
    cores: ['#4fd6ff', '#1c74fd'], fundo: <path d={TOCA(46, 19.5, 13)} strokeWidth="7" />, frente: placa(4, 18, 47, 39, 11.5),
    traco: <path d="M27.5 47.5V29M19 37l8.5-8.5L36 37" />,
  },
  etCortes: {
    cores: ['#ff86b8', '#8b3dff'], fundo: <path d={placa(27, 5, 31, 31, 8.5)} transform="rotate(10 42 20)" />, frente: placa(4, 17, 48, 40, 11.5),
    traco: (
      <>
        <circle cx="16" cy="29" r="5" />
        <circle cx="16" cy="45.5" r="5" />
        <path d="M20.4 32L43 47.5M20.4 42.5L43 27" />
      </>
    ),
  },
  etAudio: {
    cores: ['#53e6c4', '#1c8bfd'], fundo: <circle cx="44.5" cy="20" r="16" />, frente: placa(4, 17, 48, 40, 11.5),
    // um microfone de podcast, com o som saindo dele
    traco: (
      <>
        {cheio(placa(22.8, 21.5, 10.4, 17.5, 5.2))}
        <path d="M18.4 32.5v1.3a9.6 9.6 0 0 0 19.2 0v-1.3M28 43.4v6.8M22.6 50.4h10.8" />
        <path d="M12.6 28.6v6.6M43.4 28.6v6.6" opacity=".55" />
      </>
    ),
  },
  etMidias: {
    cores: ['#ffc04a', '#ff4f8b'], fundo: <path d={estrela(45, 19.5, 19)} strokeWidth="3" />, frente: placa(4, 17, 48, 40, 11.5),
    traco: (
      <>
        <path d="M10.5 49l12-13 8 8 5.5-5.5 9.5 9.5" />
        <circle className="c" cx="17.5" cy="28.5" r="4.2" />
      </>
    ),
  },
  etFinal: {
    cores: ['#b57bff', '#2f7bff'], fundo: <circle cx="46" cy="18" r="15.5" />, frente: placa(4, 20, 46, 37, 11.5),
    traco: (
      <>
        {cheio(TOCA(27, 38.5, 8.2))}
        <path className="claro" d="M39.5 17.5l4.6 4.6 8.4-9" />
      </>
    ),
  },
  // o que a IA copia de um vídeo de modelo
  ritmo: {
    cores: MARCA, fundo: <path d="M47 4L28 26h11.5l-4.5 17L55 19.5H43z" strokeWidth="4" />, frente: placa(4, 21, 48, 34, 10.5),
    traco: (
      <>
        {cheio(placa(11.5, 31.5, 13, 13, 3))}
        {cheio(placa(28, 31.5, 5.5, 13, 2.4))}
        {cheio(placa(37, 31.5, 8, 13, 3))}
      </>
    ),
  },
  cores: {
    cores: ['#ffb84a', '#ff4f8b'], fundo: <path d="M42 3.5C42 3.5 58 17 58 27.5a16 16 0 0 1-32 0C26 17 42 3.5 42 3.5z" />, frente: placa(5, 20, 39, 37, 11),
    traco: (
      <>
        <circle className="c" cx="17" cy="32.5" r="4.4" />
        <circle className="c" cx="32" cy="32.5" r="4.4" />
        <circle className="c" cx="24.5" cy="45" r="4.4" />
      </>
    ),
  },
  // a direção de um template novo
  animacao: {
    cores: ['#4fe0c8', '#1c74fd'], fundo: <circle cx="43" cy="21" r="16.5" />, frente: placa(5, 17, 48, 38, 11),
    traco: (
      <>
        <path d="M12 28.5h10M15 36h11M12 43.5h10" />
        <circle className="c" cx="38" cy="36" r="7.4" />
      </>
    ),
  },
  letras: {
    cores: ['#5cc8ff', '#5b5cff'], fundo: <circle cx="44" cy="20" r="15.5" />, frente: placa(4, 16, 50, 40, 11),
    traco: (
      <>
        <path d="M12 47l8.4-21.5L28.8 47M15 39.8h10.8M45 34.6V47" />
        <circle cx="39" cy="40.8" r="6" />
      </>
    ),
  },
  fundo: {
    cores: ['#ff9a5c', '#e5247a'], fundo: <path d={placa(25, 6, 33, 31, 9)} transform="rotate(8 41 21)" />, frente: placa(5, 19, 42, 38, 11),
    traco: <path d="M12.5 38.5l12-12M12.5 50l23.5-23.5M23.5 50.5l16-16M35 50.5l4.5-4.5" />,
  },
  detalhes: {
    cores: ['#ffd84a', '#ff7a2f'], fundo: <path d={nota(43, 21, 18.5)} strokeWidth="3" />, frente: placa(5, 20, 45, 37, 11),
    traco: (
      <>
        <path d="M13 47.5c3.6-4.6 7-4.6 10.4 0s7 4.6 10.4 0 5.4-4.2 7.4-2.4" />
        {cheio(estrela(27.5, 32, 8))}
      </>
    ),
  },
  sons: {
    cores: ['#c25cff', '#5a35e8'], fundo: <circle cx="43" cy="21" r="16.5" />, frente: placa(5, 17, 48, 39, 11),
    traco: (
      <>
        {cheio('M13 32.5h5.6l8.4-7v22l-8.4-7H13z')}
        <path d="M33.5 31.5a7.5 7.5 0 0 1 0 10M39.8 26.6a14.6 14.6 0 0 1 0 19.8" />
      </>
    ),
  },
  referencia: {
    cores: ['#7fd8ff', '#3a5cff'], fundo: <path d={placa(26, 5, 32, 30, 8)} transform="rotate(9 42 20)" />, frente: placa(5, 16, 42, 41, 11),
    traco: (
      <>
        <path d="M11 49.5l10-11.5 7 7.5 5-5.5 8.5 9.5" />
        {cheio(estrela(30, 28.5, 6.6))}
      </>
    ),
  },
  // as abas da coluna do meio
  abertura: {
    cores: ['#ffb84a', '#ff4f8b'], fundo: <circle cx="45" cy="19" r="15" />, frente: placa(4, 16, 50, 40, 11),
    traco: (
      <>
        {cheio(TOCA(20, 36, 8))}
        <path d="M34.5 30.5h11M34.5 41.5h7" />
      </>
    ),
  },
  // no pé da lateral
  efeitos: {
    cores: ['#7ee36b', '#12a9d6'], fundo: <path d={estrela(44, 20, 19.5)} />, frente: placa(5, 19, 45, 38, 11),
    traco: (
      <>
        <path d="M14 31.5h27M14 44.5h27" />
        <circle className="c" cx="33" cy="31.5" r="4.6" />
        <circle className="c" cx="21.5" cy="44.5" r="4.6" />
      </>
    ),
  },
  config: {
    cores: ['#8fa8ff', '#5a5cf0'],
    fundo: (
      <>
        <circle cx="43" cy="21" r="12.5" />
        <circle cx="43" cy="21" r="15" fill="none" strokeWidth="6.4" strokeLinecap="butt" strokeDasharray="5.9 5.88" />
      </>
    ),
    frente: placa(5, 21, 45, 36, 11),
    traco: (
      <>
        <path d="M13.5 33h8.5M34 33h7.5M13.5 45.5h15M40.5 45.5h1" />
        <circle cx="28" cy="33" r="4.6" />
        <circle cx="34.5" cy="45.5" r="4.6" />
      </>
    ),
  },
  conexoes: {
    cores: ['#3fe0b0', '#1c8dfd'], fundo: <path d="M38 5h7.5v7H49V5h7.5v7H60v9.5A12.8 12.8 0 0 1 47.2 34.3 12.8 12.8 0 0 1 34.5 21.5V12H38z" strokeWidth="2.4" />, frente: placa(5, 20, 42, 37, 11),
    traco: (
      <>
        <path d="M14.5 46.5l8-8M22 46.5h-7.5V39" />
        {cheio(estrela(32.5, 33.5, 8))}
      </>
    ),
  },
  // no Upload
  tudo: {
    cores: ['#c25cff', '#2f7bff'], fundo: <path d={estrela(44, 20, 18.5)} strokeWidth="3" />, frente: placa(5, 18, 45, 39, 11),
    traco: (
      <>
        <path d="M5.5 29.5h44M18 18.5l-4.5 11M30 18.5l-4.5 11M42 18.5l-4.5 11" />
        {cheio(TOCA(27.5, 43, 6.5))}
      </>
    ),
  },
  modelo: {
    cores: ['#7d8cff', '#2f7bff'], fundo: <path d={placa(24, 6, 35, 31, 9)} />, frente: placa(5, 22, 38, 35, 10),
    traco: <path d="M15.5 46v-2.5a7.5 7.5 0 0 1 7.5-7.5h9.5M27.5 30.5L33 36l-5.5 5.5" />,
  },
  // em "Prepare a publicação" (os vídeos curtos usam o de redes)
  capa: {
    cores: ['#ffb84a', '#ff4f8b'], fundo: <path d={estrela(45, 19, 18)} strokeWidth="3" />, frente: placa(4, 17, 52, 38, 11),
    traco: (
      <>
        <path d="M12.5 29.5h13M12.5 38h8M29.5 49.5c.8-6.6 4.6-9.8 9.9-9.8s9.1 3.2 9.9 9.8" />
        <circle className="c" cx="39.4" cy="30.5" r="5.2" />
      </>
    ),
  },
  textos: {
    cores: ['#5cc8ff', '#5b5cff'], fundo: <circle cx="43" cy="20" r="16" />, frente: placa(7, 9, 40, 48, 11),
    traco: (
      <>
        <path d="M16.5 21.5h21M25.5 34h12M25.5 45h8.5" />
        <circle className="c" cx="17.8" cy="34" r="2.7" />
        <circle className="c" cx="17.8" cy="45" r="2.7" />
      </>
    ),
  },
  idiomas: {
    cores: ['#4fe0c8', '#1c74fd'], fundo: <path d="M37 4h14.5a8.5 8.5 0 0 1 8.5 8.5v9a8.5 8.5 0 0 1-8.5 8.5H49l-6 6v-6h-6a8.5 8.5 0 0 1-8.5-8.5v-9A8.5 8.5 0 0 1 37 4z" />,
    frente: 'M26 14.5a21.2 21.2 0 1 0 0 42.4a21.2 21.2 0 0 0 0-42.4z',
    traco: <path d="M5.5 35.7h41M26 15.2c6 5.6 8.8 12.6 8.8 20.5S32 50.6 26 56.2c-6-5.6-8.8-12.6-8.8-20.5S20 20.8 26 15.2z" />,
  },
  voz: {
    cores: ['#c25cff', '#2f7bff'], fundo: <path d="M37 4h14.5a8.5 8.5 0 0 1 8.5 8.5v9a8.5 8.5 0 0 1-8.5 8.5H49l-6 6v-6h-6a8.5 8.5 0 0 1-8.5-8.5v-9A8.5 8.5 0 0 1 37 4z" />, frente: placa(4, 18, 47, 38, 11),
    traco: <path d="M12.5 33.5v7M20 29v16M27.5 24.5v25M35 30v14M42.5 34v6" />,
  },
} satisfies Record<string, Vidro>
export type IdVidro = keyof typeof DESENHOS
/** As duas cores de um ícone, para o brilho em volta dele. */
export const coresVidro = (k: IdVidro): [string, string] => (DESENHOS[k] as Vidro).cores

export function IconeVidro({ k }: { k: IdVidro }) {
  // (o id do React tem caracteres que não servem em url(#…))
  const id = 'v' + useId().replace(/\W/g, '')
  const { cores, fundo, frente, traco }: Vidro = DESENHOS[k]
  const cor = `url(#${id}f)`
  const forma = (
    <g fill={cor} stroke={cor} strokeWidth="0" strokeLinejoin="round" strokeLinecap="round">
      {fundo}
    </g>
  )
  return (
    <svg className="icvidro" viewBox="0 0 64 64" style={{ '--vc': cores[1] } as CSSProperties} aria-hidden="true">
      <defs>
        <linearGradient id={id + 'f'} gradientUnits="userSpaceOnUse" x1="14" y1="4" x2="56" y2="48">
          <stop stopColor={cores[0]} />
          <stop offset="1" stopColor={cores[1]} />
        </linearGradient>
        <linearGradient id={id + 'v'} x2="1" y2="1">
          <stop className="v1" />
          <stop className="v2" offset="1" />
        </linearGradient>
        <linearGradient id={id + 'b'} x2="1" y2="1">
          <stop className="b1" />
          <stop className="b2" offset=".55" />
          <stop className="b3" offset="1" />
        </linearGradient>
        <clipPath id={id + 'c'}>
          <path d={frente} />
        </clipPath>
        <filter id={id + 'd'} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4.2" />
        </filter>
      </defs>
      {forma}
      <g clipPath={`url(#${id}c)`}>
        <rect className="base" width="64" height="64" />
        <g filter={`url(#${id}d)`}>{forma}</g>
        <rect width="64" height="64" fill={`url(#${id}v)`} />
      </g>
      <path d={frente} fill="none" stroke={`url(#${id}b)`} strokeWidth="1.3" />
      <g className="traco">{traco}</g>
    </svg>
  )
}
