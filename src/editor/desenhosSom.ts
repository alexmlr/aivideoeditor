// Os desenhos de "Trilha e efeitos": o jeito de cada clima da música, em linhas, e o traço (24×24) de cada efeito pronto.
import { barra, linha } from './desenhosVoz'
import type { Clima, Efeito } from './sonsIA'

/** O quadro do desenho do clima (ele estica para o tamanho do cartão). */
export const LARG_CLIMA = 96
export const ALT_CLIMA = 40
const MEIO = ALT_CLIMA / 2
/** Doze barras; `h` = meia altura de cada uma. */
const barras = (h: (i: number) => number, y: (h: number) => number = () => MEIO) => Array.from({ length: 12 }, (_, i) => barra(4 + i * 8, h(i), y(h(i)))).join('')
const PULO = [6, 15, 9, 17, 5, 13, 8, 17, 6, 15, 10, 4]

export const DESENHO_CLIMA: Record<Clima, string> = {
  // ondas longas
  calma: linha((x) => 14 + 6 * Math.sin(x / 13), 2, 4, 92) + linha((x) => 27 + 5 * Math.sin(x / 13 + 1.3), 2, 4, 92),
  // sobe aos poucos
  inspiradora: barras((i) => 1.5 + 14.5 * (i / 11) ** 1.4, (h) => 36 - h),
  // pula sem parar
  animada: barras((i) => PULO[i]),
  // passo firme, sempre igual
  corporativa: barras((i) => [8, 14, 8][i % 3]),
  // cresce, chega ao máximo e se despede
  emocionante: barras((i) => 1.5 + 16 * Math.sin((Math.PI * (i + 0.5)) / 12) ** 2),
  // degraus de sinal digital
  tecnologia: 'M4 29H14V11H24V22H34V7H46V33H56V17H66V26H76V9H86V29H92',
  // três batidas grandes, cada uma com o seu eco
  epica: barras((i) => [18, 9, 5, 3][i % 4]),
  // o grave e os pratos, sempre se alternando
  urbana: barras((i) => [17, 3, 8, 3][i % 4]),
  // baixinha e quase igual, um pouco fora do lugar
  lofi: barras((i) => [6, 8, 5, 9, 6, 7][i % 6]),
  // uma fita que ondula
  elegante: linha((x) => 20 + 10 * Math.sin(x / 11), 2, 4, 92) + linha((x) => 20 + 10 * Math.sin(x / 11 + 0.55), 2, 4, 92),
  // notas que pulam
  divertida: 'M6 30l10-18 10 18 10-22 10 22 10-14 10 14 10-20 10 20',
  // quase nada e, de repente, um susto
  suspense: barras((i) => [2, 2, 3, 2, 2, 13, 2, 2, 3, 2, 2, 18][i]),
}

export const IC_EFEITO: Record<Efeito, string> = {
  passagem: 'M3 7.5h9.5M5.5 12h11M3 16.5h9.5M15.5 5.5l5.5 6.5-5.5 6.5',
  pop: 'M10.5 7a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.6zM7.4 12.6a3.4 3.4 0 0 1 2.6-2.4M18.6 3.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  impacto: 'M12 3v9.5M8.3 9L12 12.7 15.7 9M4 19.5h16M6 16l-2-2.2M18 16l2-2.2',
  suspense: 'M4 19v-1.2M8 19v-3.6M12 19v-7M16 19V8.4M20 19V4',
  aviso: 'M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.8H5zM10.2 20.8a2 2 0 0 0 3.6 0M12 3v2.5',
  teclado: 'M4.5 6.5h15A1.5 1.5 0 0 1 21 8v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16V8a1.5 1.5 0 0 1 1.5-1.5zM7 10.2h.1M10.3 10.2h.1M13.6 10.2h.1M16.9 10.2h.1M8.5 13.9h7',
  foto: 'M4.5 8h3l1.6-2.6h5.8L16.5 8h3A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z',
  aplausos: 'M7.6 13.8l-2.4-2.4a1.35 1.35 0 0 1 1.9-1.9l3 3-4-4A1.35 1.35 0 0 1 8 6.6l4 4-2.7-2.7a1.35 1.35 0 0 1 1.9-1.9l4.7 4.7.3-1.9a1.35 1.35 0 0 1 2.7.3l-.5 5a6 6 0 0 1-10 3.9zM15.3 3l.5 1.9M19 4.3l-1.2 1.6M21 8l-2 .4',
}
