// Utilitários de XML sobre a interface DOM padrão (navegador ou @xmldom/xmldom nos testes).

const ELEMENTO = 1
const TEXTO = 3

export function filhos(el: Element, ...nomes: string[]): Element[] {
  const out: Element[] = []
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === ELEMENTO && (nomes.length === 0 || nomes.includes((n as Element).tagName))) out.push(n as Element)
  }
  return out
}

export function filho(el: Element, nome: string): Element | null {
  return filhos(el, nome)[0] ?? null
}

/** Segue um caminho de filhos diretos ("media/video/samplecharacteristics"), sempre pelo primeiro de cada nome. */
export function caminho(el: Element, rota: string): Element | null {
  let atual: Element | null = el
  for (const parte of rota.split('/')) {
    if (!atual) return null
    atual = filho(atual, parte)
  }
  return atual
}

export function texto(el: Element | null): string {
  return el?.textContent ?? ''
}

/** Primeiro filho `nome` cujo filho `campo` tem o texto `valor` (equivale a nome[campo='valor']). */
export function filhoOnde(el: Element, nome: string, campo: string, valor: string): Element | null {
  return filhos(el, nome).find((f) => texto(filho(f, campo)) === valor) ?? null
}

/** Todos os descendentes com a tag dada, em ordem de documento. */
export function descendentes(el: Element | Document, nome: string): Element[] {
  return Array.from(el.getElementsByTagName(nome))
}

/** Escreve o texto do filho `tag`, criando-o no fim se não existir (SetT do gerador original). */
export function definir(n: Element, tag: string, valor: string | number): void {
  let e = filho(n, tag)
  if (!e) {
    e = n.ownerDocument!.createElement(tag)
    n.appendChild(e)
  }
  e.textContent = String(valor)
}

export function remover(n: Node): void {
  n.parentNode?.removeChild(n)
}

/** Tira os textos só de espaço (indentação), como o XmlDocument do .NET ao carregar. */
export function limparEspacos(n: Node): void {
  for (let c = n.firstChild; c; ) {
    const prox = c.nextSibling
    if (c.nodeType === TEXTO && !/\S/.test(c.nodeValue ?? '')) n.removeChild(c)
    else if (c.nodeType === ELEMENTO) limparEspacos(c)
    c = prox
  }
}

const escTexto = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escAttr = (s: string) => escTexto(s).replace(/"/g, '&quot;')

/** Serializa com tabulação, no formato do export do Premiere (cabeçalho UTF-8 e DOCTYPE xmeml). */
export function serializarXmeml(doc: Document): string {
  const linhas: string[] = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE xmeml>']
  const escrever = (el: Element, nivel: number) => {
    const tab = '\t'.repeat(nivel)
    const attrs = Array.from(el.attributes).map((a) => ` ${a.name}="${escAttr(a.value)}"`).join('')
    const els = filhos(el)
    if (els.length === 0) {
      // referência a um arquivo já descrito: o Premiere escreve <file id="file-1"/>
      if (!el.firstChild && attrs) linhas.push(`${tab}<${el.tagName}${attrs}/>`)
      else linhas.push(`${tab}<${el.tagName}${attrs}>${escTexto(el.textContent ?? '')}</${el.tagName}>`)
      return
    }
    linhas.push(`${tab}<${el.tagName}${attrs}>`)
    for (const c of els) escrever(c, nivel + 1)
    linhas.push(`${tab}</${el.tagName}>`)
  }
  escrever(doc.documentElement, 0)
  return linhas.join('\n') + '\n'
}
