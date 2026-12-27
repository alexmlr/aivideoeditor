// Onde a abertura pode entrar: no começo do vídeo ou depois de uma das primeiras falas (o gancho: a fala prende quem assiste, e a abertura
// vem em seguida). A pessoa escolhe na aba Aberturas ou arrastando a abertura na linha do tempo.
import { textoMantido } from '../core/inserts'
import type { Fala, Fonte, ItemRoteiro } from '../core/tipos'
import { falasMantidas } from './cobertura'

/** Quantas das primeiras falas podem vir antes dela. */
const GANCHOS = 6
/** As falas depois das quais ela pode entrar (`b` = onde cada uma acaba, no tempo da gravação). Depois da última não sobra vídeo. */
export const falasDeGancho = (items: ItemRoteiro[], fontes: Fonte[], fps?: number) =>
  falasMantidas(items, fontes, fps)
    .slice(0, -1)
    .slice(0, GANCHOS)
    .map((f) => ({ uid: f.uid, b: f.b, txt: textoMantido(items[f.i] as Fala).trim() }))
/** `n` = depois de quantas falas (0 = no começo). */
export const nomeDoLugar = (n: number) => (n ? 'Depois da ' + n + 'ª fala' : 'No começo')
