// Gera src/xml/__gabaritos__/: roda o gerador ORIGINAL (Prototipo/Videos_CT/scripts/gerar_video_ct.ps1, PowerShell 5.1)
// em planos aleatórios no formato que a plataforma exporta (semente fixa) e guarda plano + XML gerado (gzip).
// Uso: node scripts/gerar-gabaritos-xml.mjs   (só no Windows, com o protótipo na pasta Prototipo/)
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const SCRIPT = join(RAIZ, 'Prototipo/Videos_CT/scripts/gerar_video_ct.ps1')
const REFERENCIA = join(RAIZ, 'Prototipo/Videos_CT/video_01.xml')
const DESTINO = join(RAIZ, 'src/xml/__gabaritos__')
mkdirSync(DESTINO, { recursive: true })
const tmp = mkdtempSync(join(tmpdir(), 'gab-xml-'))

function mulberry32(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261205)
const entre = (a, b) => a + rnd() * (b - a)
const inteiro = (a, b) => Math.floor(entre(a, b + 1))
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)]
const chance = (p) => rnd() < p
const r3 = (x) => Math.round(x * 1000) / 1000
const r6 = (x) => Math.round(x * 1e6) / 1e6

const PASTAS = [
  'C:/Users/fulano/Vídeos/Aula 3',
  'E:\\Projetos\\Edição (final)\\cliente #2',
  'D:/Gravações/Ação & reação [v2]',
  "C:/Users/Ana D'Ávila/Desktop/projeto+teste",
  'F:/a/b/c/100% real/ç~ã!*',
]
const RESOLUCOES = [[1920, 1080], [3840, 2160], [1280, 720], [2560, 1440], [1080, 1920], [1176, 557], [4096, 2160], [640, 480]]
const NOMES = ['máquina', 'peça', 'eixo', 'ferramenta', 'ação', 'cena & corte', 'teste [1]', 'vídeo', 'B-roll']

function plano(k) {
  const pasta = sorteio(PASTAS)
  const nArqs = sorteio([1, 1, 1, 2, 3])
  const cameras = []
  for (let i = 0; i < nArqs; i++) {
    const [w, h] = sorteio(RESOLUCOES.slice(0, 5))
    const nome = `${sorteio(['GX01', 'Câmera A', 'parte (1)', 'C0042'])}_${i + 1}.${sorteio(['MP4', 'mp4', 'mov', 'MXF'])}`
    const cobre = Math.max(1920 / w, 1080 / h)
    cameras.push({
      nome, tamanho: inteiro(1e6, 9e9), assinatura: `${inteiro(1, 999)}-${inteiro(1, 999)}`, caminho: `${pasta}/${nome}`,
      duracao: r3(entre(30, 1500)), largura: w, altura: h,
      escala: r3(entre(1, 1.6) * cobre * 100), centroX: r6(entre(-0.2, 0.2)), centroY: chance(0.2) ? 0 : r6(entre(-0.2, 0.2)),
    })
  }
  const cortes = []
  let acc = 0
  const nCortes = inteiro(1, 40)
  for (let i = 0; i < nCortes; i++) {
    const camera = inteiro(0, nArqs - 1)
    const len = chance(0.15) ? entre(0.05, 0.5) : entre(0.5, 25)
    const origemInicio = r3(entre(0, Math.max(0, cameras[camera].duracao - len)))
    const seqInicio = r3(acc)
    const seqFim = r3(acc + len)
    cortes.push({ seqInicio, seqFim, origemInicio, camera })
    acc = seqFim
  }
  const total = acc
  const broll = []
  const nBroll = inteiro(0, 12)
  for (let i = 0; i < nBroll; i++) {
    const inicio = r3(entre(0, Math.max(0, total - 1)))
    const dur = chance(0.3) ? entre(0.3, 2) : entre(3, 4)
    if (chance(0.25) && broll.length) {
      const b = { ...sorteio(broll), inicio, fim: r3(inicio + dur) } // mesmo arquivo de novo
      if (b.duracao && b.duracao < b.fim - b.inicio) b.fim = r3(b.inicio + b.duracao)
      broll.push(b)
      continue
    }
    const [w, h] = sorteio(RESOLUCOES)
    const imagem = chance(0.35)
    const ext = imagem ? sorteio(['.jpg', '.PNG', '.jpeg', '.png', '.JPG']) : sorteio(['.mp4', '.MP4', '.mov'])
    const nome = `${sorteio(NOMES)} ${i + 1}${ext}`
    const b = { nome, tamanho: inteiro(1e4, 1e9), caminho: `${pasta}/${nome}`, largura: w, altura: h, inicio, fim: r3(inicio + dur), nota: `insert ${i}` }
    if (!imagem) {
      b.duracao = r3(chance(0.2) ? entre(0.5, 3) : entre(4, 60))
      b.fps = chance(0.85) ? 29.97 : sorteio([25, 30, 23.976, 59.94])
      if (chance(0.8) && b.duracao < b.fim - b.inicio) b.fim = r3(b.inicio + b.duracao)
    }
    broll.push(b)
  }
  const p = {
    nome: `${sorteio(['Aula', 'Vídeo', 'Projeto & teste <1>'])} ${k}`,
    referenciaXml: REFERENCIA,
    saidaXml: join(tmp, `gab_${k}.xml`),
    inicioConteudo: chance(0.75) ? 0 : sorteio([5.005, 2.5, 1]),
    camera: cameras[0], cameras, cortes, broll,
    brollDissolveQuadros: sorteio([12, 12, 12, 0, 6]),
    somenteVideo: true,
    permitirOffline: true,
  }
  if (chance(0.5)) p.semLumetri = true
  if (chance(0.7)) {
    const motions = []
    for (let i = 0, n = inteiro(1, 8); i < n; i++) {
      const inicio = r3(entre(0, Math.max(0, total - 1)))
      const duracao = r3(entre(1, 6))
      const nome = `motion_${i + 1} ${sorteio(['título', 'lista', 'número'])}.mov`
      const m = { nome, tamanho: inteiro(1e5, 1e9), caminho: `${pasta}/motions/${nome}`, largura: 1920, altura: 1080, inicio, fim: r3(inicio + duracao), duracao, fps: 29.97, nota: `motion ${i}` }
      if (chance(0.6)) {
        const sn = sorteio(['whoosh.wav', 'pop (1).wav', 'clique.wav', `som ${i}.wav`])
        m.som = { nome: sn, caminho: `${pasta}/sons/${sn}`, tamanho: inteiro(1e4, 1e7), duracao: r3(chance(0.1) ? entre(0.001, 0.02) : entre(0.2, 5)) }
      }
      motions.push(m)
    }
    p.motions = motions
  }
  return p
}

const N = 24
const indice = []
for (let k = 1; k <= N; k++) {
  const p = plano(k)
  const arqPlano = join(tmp, `plano_${k}.json`)
  writeFileSync(arqPlano, JSON.stringify(p, null, 1), 'utf8')
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Plano', arqPlano], { stdio: ['ignore', 'ignore', 'inherit'] })
  const xml = readFileSync(p.saidaXml)
  const { referenciaXml, saidaXml, ...guardar } = p
  const nome = `caso_${String(k).padStart(2, '0')}`
  writeFileSync(join(DESTINO, `${nome}.xml.gz`), gzipSync(xml, { level: 9 }))
  indice.push({ nome, plano: guardar })
  console.log(`${nome}: ${p.cortes.length} cortes, ${p.broll.length} inserts, ${p.motions?.length ?? 0} motions, ${(xml.length / 1024) | 0} KB`)
}
writeFileSync(join(DESTINO, 'planos.json'), JSON.stringify(indice, null, 1) + '\n', 'utf8')
rmSync(tmp, { recursive: true, force: true })
