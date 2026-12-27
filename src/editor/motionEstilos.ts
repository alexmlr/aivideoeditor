// Os estilos de placa, por família: cada arquivo é uma.
import type { Arranjo, PlacaKit } from '../core/kits'
import type { Estilo } from './motionEstilo'
import { aero, balao, calor, cromo, holo, neon, opala, ouro, strass, synth } from './motionEstiloLuz'
import { campeonato, conversa, cyber, embarque, feixe, mapa, matriz, pixel, planilha, planta, podcast, relevo, telejornal, terminal, vhs } from './motionEstiloTela'
import { album, aquarela, bordado, cupom, gibi, grafite, ingresso, jornal, lousa, manga, pincel, recado, recortes, riso } from './motionEstiloPapel'
import { bauhaus, botanico, cinetico, deco, executivo, fio, gotico, memphis, nuvem, retrospecto, suico, viral } from './motionEstiloForma'

export const ESTILOS: Record<Exclude<PlacaKit, Arranjo>, Estilo> = {
  opala, cromo, balao, aero, neon, synth, holo, calor, ouro, strass,
  cyber, vhs, pixel, terminal, matriz, embarque, planta, feixe, relevo, conversa, podcast, telejornal, campeonato, mapa, planilha,
  riso, jornal, recado, album, recortes, lousa, pincel, aquarela, grafite, gibi, manga, cupom, ingresso, bordado,
  suico, bauhaus, memphis, deco, botanico, cinetico, viral, fio, gotico, executivo, nuvem, retrospecto,
}
/** O estilo de uma placa (as doze primeiras não têm: estão em motionPlacas.ts). */
export const estiloDe = (p: PlacaKit): Estilo | undefined => (ESTILOS as Partial<Record<PlacaKit, Estilo>>)[p]
