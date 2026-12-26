// O tamanho da caixa da prévia, guardado. Lido do elemento a cada quadro, logo depois de a agulha andar, ele obrigava o navegador a
// refazer a conta da página inteira.
const caixas = new WeakMap<HTMLElement, { w: number; h: number }>()

export function tamanhoDe(caixa: HTMLElement): { w: number; h: number } {
  const ja = caixas.get(caixa)
  if (ja) return ja
  const t = { w: caixa.clientWidth, h: caixa.clientHeight }
  caixas.set(caixa, t)
  new ResizeObserver(() => {
    t.w = caixa.clientWidth
    t.h = caixa.clientHeight
  }).observe(caixa)
  return t
}
