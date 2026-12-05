// Roteiro (opcional) enviado no upload: .txt, .md, .srt, .vtt ou .docx, lido no navegador.

/** .docx = zip; lê word/document.xml direto no navegador (DecompressionStream), sem biblioteca. */
export async function lerDocx(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer())
  const dv = new DataView(buf.buffer)
  let e = buf.length - 22
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error('o arquivo não parece um .docx')
  const n = dv.getUint16(e + 10, true)
  let p = dv.getUint32(e + 16, true)
  const td = new TextDecoder()
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const met = dv.getUint16(p + 10, true)
    const cs = dv.getUint32(p + 20, true)
    const nl = dv.getUint16(p + 28, true)
    const xl = dv.getUint16(p + 30, true)
    const cl = dv.getUint16(p + 32, true)
    const lho = dv.getUint32(p + 42, true)
    const nome = td.decode(buf.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/')
    if (nome === 'word/document.xml') {
      const ini = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true)
      const dados = buf.slice(ini, ini + cs)
      const xml =
        met === 0
          ? dados
          : new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
      const d = new DOMParser().parseFromString(td.decode(xml), 'application/xml')
      const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
      return [...d.getElementsByTagNameNS(W, 'p')]
        .map((pp) => [...pp.getElementsByTagNameNS(W, 't')].map((t) => t.textContent).join(''))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    }
    p += 46 + nl + xl + cl
  }
  throw new Error('não achei o texto dentro do .docx')
}

export async function lerRoteiro(file: File): Promise<string> {
  const t = /\.docx$/i.test(file.name) ? await lerDocx(file) : (await file.text()).replace(/^﻿/, '')
  return t.trim()
}
