// O movimento das cenas sem o mascote (AcoesSem.tsx), escrito curto: "0 o0 y10|15 o1 y0|80|90 o0" quer dizer que em 0% a peça está invisível e 10
// abaixo; em 15% apareceu no lugar; fica até 80% e some até 90%. O que não muda num ponto continua como estava.
//   x y = anda · s sx sy = tamanho · r = gira · k = inclina · o = opacidade · d = quanto do traço falta riscar · h = muda a cor
//   a letra sozinha é o jeito de ir até o ponto seguinte: l = sempre igual, b = passa um pouco e volta, i = cai (acelera)

const JEITO: Record<string, string> = { l: 'linear', b: 'cubic-bezier(.3,1.7,.5,1)', i: 'cubic-bezier(.55,0,.9,.5)' }
const NORMAL = 'cubic-bezier(.45,.05,.2,1)'
const INICIO = { x: 0, y: 0, sx: 1, sy: 1, r: 0, k: 0, o: 1, d: 0, h: 0 }
type Chave = keyof typeof INICIO

/** Os quadros-chave do navegador. mais = tudo isso mais tarde, em % (para uma peça vir depois da outra). */
export function quadrosDe(f: string, mais = 0): Keyframe[] {
  const usa = new Set<string>()
  let v = { ...INICIO }
  const pontos = f.split('|').map((parte) => {
    const [em, ...tokens] = parte.trim().split(/\s+/)
    let easing = NORMAL
    v = { ...v }
    for (const t of tokens) {
      const m = /^([a-z]+)(-?[\d.]+)?$/.exec(t)
      if (!m || Number.isNaN(+em)) throw Error('movimento: ' + parte)
      const [, c, n] = m
      if (n === undefined) {
        if (!JEITO[c]) throw Error('movimento: ' + parte)
        easing = JEITO[c]
        continue
      }
      if (c === 's') v.sx = v.sy = +n
      else if (c in v) v[c as Chave] = +n
      else throw Error('movimento: ' + parte)
      usa.add(c === 'o' || c === 'd' || c === 'h' ? c : 't')
    }
    return { em: Math.min(100, Math.max(0, +em + mais)), v, easing }
  })
  // (o navegador recusa pontos fora de ordem)
  pontos.forEach((p, i) => {
    if (i && p.em < pontos[i - 1].em) throw Error('movimento fora de ordem: ' + f)
  })
  if (pontos[0].em > 0) pontos.unshift({ ...pontos[0], em: 0 })
  const fim = pontos[pontos.length - 1]
  if (fim.em < 100) pontos.push({ ...fim, em: 100 })
  return pontos.map(({ em, v: p, easing }) => ({
    offset: em / 100,
    easing,
    ...(usa.has('t') && { transform: `translate(${p.x}px,${p.y}px) rotate(${p.r}deg) skewX(${p.k}deg) scale(${p.sx},${p.sy})` }),
    ...(usa.has('o') && { opacity: p.o }),
    ...(usa.has('d') && { strokeDashoffset: p.d }),
    ...(usa.has('h') && { filter: `hue-rotate(${p.h}deg)` }),
  }))
}
