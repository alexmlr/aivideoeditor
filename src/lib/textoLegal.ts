// O formato simples dos textos legais: "# Título", "## Seção", "### Item", "- lista", **negrito** e parágrafos separados por linha.
export type Bloco = { t: 'h1' | 'h2' | 'h3' | 'p'; texto: string } | { t: 'ul'; itens: string[] }

export function blocos(texto: string): Bloco[] {
  const out: Bloco[] = []
  let solto: string[] = []
  const fechar = () => {
    if (solto.length) out.push({ t: 'p', texto: solto.join(' ') })
    solto = []
  }
  for (const linha of texto.replace(/\r/g, '').split('\n').map((l) => l.trim())) {
    const titulo = /^(#{1,3})\s+(.*)$/.exec(linha)
    const item = /^[-•*]\s+(.*)$/.exec(linha)
    if (!linha) fechar()
    else if (titulo) {
      fechar()
      out.push({ t: (['h1', 'h2', 'h3'] as const)[titulo[1].length - 1], texto: titulo[2] })
    } else if (item) {
      fechar()
      const u = out[out.length - 1]
      if (u?.t === 'ul') u.itens.push(item[1])
      else out.push({ t: 'ul', itens: [item[1]] })
    } else solto.push(linha)
  }
  fechar()
  return out
}
