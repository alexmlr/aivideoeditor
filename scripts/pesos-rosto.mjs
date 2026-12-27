// Gera src/media/rosto.bin, os pesos da rede que acha rostos (src/media/rostoRede.ts), a partir do modelo YuNet da OpenCV:
//   node scripts/pesos-rosto.mjs caminho/para/face_detection_yunet_2023mar.onnx
// O modelo está em https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet (licença MIT, que vai dentro do arquivo).
// O arquivo gerado: a licença em texto, um zero, e os números de cada camada, na ordem em que a rede os usa, em 16 bits.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const SHA256 = '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'
const LICENCA = `YuNet face detection model (opencv_zoo, face_detection_yunet_2023mar), without the landmark heads and converted to 16-bit floats.

MIT License

Copyright (c) 2020 Shiqi Yu <shiqi.yu@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`

/** Os campos de uma mensagem protobuf (o formato do .onnx): [número, valor]. */
function campos(b) {
  const out = []
  let i = 0
  const varint = () => {
    let r = 0n
    let s = 0n
    let x
    do {
      x = b[i++]
      r |= BigInt(x & 127) << s
      s += 7n
    } while (x & 128)
    return Number(r)
  }
  while (i < b.length) {
    const k = varint()
    if ((k & 7) === 0) out.push([k >> 3, varint()])
    else if ((k & 7) === 2) {
      const n = varint()
      out.push([k >> 3, b.subarray(i, i + n)])
      i += n
    } else if ((k & 7) === 5) i += 4
    else i += 8
  }
  return out
}
const texto = (x) => new TextDecoder().decode(x)

/** De 32 para 16 bits (IEEE 754), arredondando para o mais perto. */
function meia(v) {
  const f = new Float32Array([v])
  const [x] = new Uint32Array(f.buffer)
  const sinal = (x >>> 16) & 0x8000
  const e = ((x >>> 23) & 255) - 112
  const m = x & 0x7fffff
  if (e >= 31) throw new Error('não cabe em 16 bits: ' + v)
  if (e <= 0) return e < -10 ? sinal : sinal | Math.round((m | 0x800000) / 2 ** (14 - e))
  // (o arredondamento pode subir o expoente: a soma cuida disso)
  return sinal | ((e << 10) + Math.round(m / 8192))
}

const [, , entrada] = process.argv
if (!entrada) throw new Error('Diga onde está o .onnx: node scripts/pesos-rosto.mjs caminho/para/face_detection_yunet_2023mar.onnx')
const onnx = readFileSync(entrada)
if (createHash('sha256').update(onnx).digest('hex') !== SHA256) throw new Error('Este não é o face_detection_yunet_2023mar.onnx.')
const grafo = campos(campos(onnx).find(([f]) => f === 7)[1])
const pesos = new Map()
for (const [f, v] of grafo) {
  if (f !== 5) continue
  const c = campos(v)
  const cru = c.find(([x]) => x === 9)?.[1]
  if (cru) pesos.set(texto(c.find(([x]) => x === 8)[1]), cru)
}
const nums = []
for (const [f, v] of grafo) {
  if (f !== 1) continue
  const c = campos(v)
  if (texto(c.find(([x]) => x === 4)[1]) !== 'Conv') continue
  const [, peso, desvio] = c.filter(([x]) => x === 1).map(([, x]) => texto(x))
  // (os pontos do rosto, olhos, nariz e boca, não são usados)
  if (peso.includes('multi_level_kps')) continue
  for (const n of [peso, desvio]) {
    const b = pesos.get(n)
    for (let i = 0; i < b.length; i += 4) nums.push(b.readFloatLE(i))
  }
}
// (os números começam num byte par)
const cabeca = Buffer.from(LICENCA + (Buffer.byteLength(LICENCA) % 2 ? '\0' : ' \0'))
const corpo = Buffer.alloc(nums.length * 2)
nums.forEach((v, i) => corpo.writeUInt16LE(meia(v), i * 2))
const saida = new URL('../src/media/rosto.bin', import.meta.url)
writeFileSync(saida, Buffer.concat([cabeca, corpo]))
console.log('src/media/rosto.bin: ' + nums.length + ' números, ' + (cabeca.length + corpo.length) + ' bytes')
