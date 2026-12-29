// Um .zip simples, sem compressão, feito aqui mesmo: para baixar de uma vez as legendas de vários idiomas.
const TAB = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
export function crc32(b: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** O .zip com estes arquivos de texto. */
export function zipTextos(arquivos: { nome: string; texto: string }[], quando = new Date()): Blob {
  const enc = new TextEncoder()
  const hora = (quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1)
  const dia = ((Math.max(1980, quando.getFullYear()) - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate()
  const partes: Uint8Array<ArrayBuffer>[] = []
  const indice: Uint8Array<ArrayBuffer>[] = []
  let em = 0
  for (const a of arquivos) {
    const nome = enc.encode(a.nome)
    const dados = enc.encode(a.texto)
    // os campos iguais no arquivo e no índice (o bit 11 diz que o nome é UTF-8)
    const comum = [20, 0x0800, 0, hora, dia]
    const campos = (v: DataView, o: number) => {
      comum.forEach((x, i) => v.setUint16(o + i * 2, x, true))
      v.setUint32(o + 10, crc32(dados), true)
      v.setUint32(o + 14, dados.length, true)
      v.setUint32(o + 18, dados.length, true)
      v.setUint16(o + 22, nome.length, true)
    }
    const h = new Uint8Array(30 + nome.length)
    const vh = new DataView(h.buffer)
    vh.setUint32(0, 0x04034b50, true)
    campos(vh, 4)
    h.set(nome, 30)
    const c = new Uint8Array(46 + nome.length)
    const vc = new DataView(c.buffer)
    vc.setUint32(0, 0x02014b50, true)
    vc.setUint16(4, 20, true)
    campos(vc, 6)
    vc.setUint32(42, em, true)
    c.set(nome, 46)
    partes.push(h, dados)
    indice.push(c)
    em += h.length + dados.length
  }
  const fim = new Uint8Array(22)
  const vf = new DataView(fim.buffer)
  vf.setUint32(0, 0x06054b50, true)
  vf.setUint16(8, arquivos.length, true)
  vf.setUint16(10, arquivos.length, true)
  vf.setUint32(12, indice.reduce((a, x) => a + x.length, 0), true)
  vf.setUint32(16, em, true)
  return new Blob([...partes, ...indice, fim], { type: 'application/zip' })
}
