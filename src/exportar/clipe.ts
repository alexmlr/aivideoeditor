// Um vídeo curto em pé (Reels e Shorts) num MP4: o pedaço do vídeo pronto, com a janela que segue o rosto, a legenda e o gancho no alto. É a
// mesma cena da prévia (editor/cenaFinal.ts), com o som cortado no mesmo lugar. A abertura e o encerramento ficam de fora.
import { recortarCortes, type Clipe } from '../core/clipes'
import { cortarMistura } from '../core/audio/sons'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { foraDasCenas, janelasDasCenas, montarPlano } from '../core/plano'
import { FPS_PADRAO } from '../core/trechos'
import { trechosDaGravacao } from '../editor/agora'
import type { Insert } from '../editor/buscaInserts'
import { clipePronto, enqDaMidia, type JeitoClipe } from '../editor/cenaFinal'
import { quadroFinal } from '../editor/enquadramento'
import { moSomWav } from '../editor/motionSom'
import { sonsParaExportar } from '../editor/sonsVideo'
import { ehVertical } from '../editor/store'
import { vozParaExportar } from '../editor/vozEstado'
import { insertsDoPlano } from './exportar'
import { renderizarMp4 } from './mp4'

const SR = 48000

export interface PedidoClipe {
  clipe: Pick<Clipe, 'gancho'>
  /** Onde ele está no vídeo sem a abertura (s). */
  lim: [number, number]
  jeito: JeitoClipe
  somOn: boolean
  destino: FileSystemWritableFileStream
  prog: (p: number) => void
  parar?: () => boolean
}
export async function renderizarClipe({ clipe, lim, jeito, somOn, destino, prog, parar }: PedidoClipe): Promise<{ avisos: string[] }> {
  const [x0, x1] = lim
  const { items, fontes, ranges, edDur } = trechosDaGravacao()
  const cena = await clipePronto(clipe, lim, jeito)
  if (parar?.()) throw new Error('Cancelado.')
  const { plano } = montarPlano({
    items, fontes, fps: fontes[0]?.fps || FPS_PADRAO, quadro: quadroFinal(ehVertical(fontes)), trechos: { ranges, edDur },
    caminhoDe: (n) => n, arquivoBanco: () => null, stockHit: () => null, ytHit: () => null, ytInicio: () => 0,
  })
  // as mídias enviadas que aparecem neste pedaço, com o lugar que têm na tela em pé
  const arquivos = new Map<string, File>()
  for (const it of items)
    for (let c = 0; it.type === 'row' && c < CAMADAS_MAX; c++) {
      const v = insDe(it, c) as Insert | undefined
      if (v?.name && v.file) arquivos.set(v.name, v.file)
    }
  const nele = (b: { inicio: number; fim: number }) => b.inicio < x1 && b.fim > x0
  const cenas = janelasDasCenas(cena.motions.map(({ m, inicio }) => ({ m, inicio: inicio + x0 })))
  const dele = <I extends Parameters<typeof foraDasCenas>[0][number]>(l: I[]) => foraDasCenas(l.filter(nele), cenas)
  const deitado = { ...plano, broll: plano.broll && dele(plano.broll), brollCamadas: plano.brollCamadas?.map(dele) }
  const medidas = [...(deitado.broll ?? []), ...(deitado.brollCamadas ?? []).flat()]
  const inserts = (await insertsDoPlano(deitado, (n) => arquivos.get(n) ?? null)).map((x, i) => ({
    ...x,
    inicio: x.inicio - x0,
    fim: x.fim - x0,
    fimEfeito: x.fimEfeito == null ? undefined : x.fimEfeito - x0,
    // (cortada pelo fim do vídeo curto, ela não se despede)
    transicoes: x.fim > x1 ? { entrada: x.transicoes ? x.transicoes.entrada : { quadros: 12 }, saida: null } : x.transicoes,
    enq: enqDaMidia(x.enq, medidas[i].largura, medidas[i].altura),
  }))
  const [voz, sons, somMotions] = await Promise.all([
    vozParaExportar(),
    sonsParaExportar({ clipe: true }),
    Promise.all(cena.motions.map(async ({ m }) => (somOn && m.som !== false ? ((await moSomWav(m, cena.Q).catch(() => null))?.buf ?? null) : null))),
  ])
  return renderizarMp4({
    W: cena.Q.w,
    H: cena.Q.h,
    dur: cena.edDur,
    cortes: recortarCortes(plano.cortes, x0, x1),
    cameras: fontes.map((f) => ({ arquivo: f.file, enq: f.enq, off: f.off })),
    enqEm: cena.enqEm,
    inserts,
    motions: cena.motions.map(({ m, inicio }, i) => ({ m, inicio, som: somMotions[i] })),
    legenda: cena.legenda,
    porCima: cena.gancho?.pintar,
    voz,
    sons: sons && { ...sons, mix: cortarMistura(sons.mix, x0, x1, SR) },
    destino,
    prog,
    parar,
  })
}
