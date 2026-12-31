/** As últimas contas, por tudo de que elas dependem: o mouse andando em cima de uma coisa não refaz nenhuma. `tem` = esta já está feita. */
export function guardadas<T>(quantas = 4) {
  let xs: { de: unknown[]; v: T }[] = []
  const acha = (de: unknown[]) => xs.find((y) => y.de.length === de.length && y.de.every((a, i) => a === de[i]))
  const pega = (de: unknown[], faz: () => T): T => {
    const x = acha(de)
    const novo = x ?? { de, v: faz() }
    xs = [novo, ...xs.filter((y) => y !== x)].slice(0, quantas)
    return novo.v
  }
  return Object.assign(pega, { tem: (de: unknown[]) => !!acha(de) })
}
