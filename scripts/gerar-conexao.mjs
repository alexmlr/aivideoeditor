// Gera o que a pessoa instala para ligar a IA dela ao editor (Conexões), em public/conexao:
//   zivo.mcpb      a extensão do Claude para computador: um zip com o manifesto, a ponte e o ícone
//   zivo-mcp.tgz   o mesmo programa para os outros (Claude Code, Cursor, VS Code, terminal), pelo npx
// A ponte é scripts/conexao/ponte.mjs, com a lista de ferramentas de src/core/ponte.ts dentro. Os arquivos saem sempre iguais, byte por byte:
// src/core/ponte.test.ts confere se estão em dia.
// Uso: npm run conexao
//
// Quem já instalou recebe as ferramentas novas da própria página. Se for a ponte que mudou, suba PONTE.versao: a extensão é baixada de novo, e o
// npx, que guarda o programa pelo endereço, só busca outro se o endereço mudar (zivo-mcp.tgz?v=2, em src/editor/conexoes.ts).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { FERRAMENTAS, INSTRUCOES, PONTE } from '../src/core/ponte.ts'

const SAIDA = new URL('../public/conexao/', import.meta.url)
const SITE = PONTE.sites[0]
const DESCRICAO = 'Edite vídeos no Zivo conversando com a sua IA: ela corta falas, cria motions, legendas, abertura, títulos e traduções no projeto aberto no seu navegador.'

/** A ponte pronta para rodar. */
export function ponte() {
  const fonte = readFileSync(new URL('conexao/ponte.mjs', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  const dados = { ...PONTE, ferramentas: FERRAMENTAS, instrucoes: INSTRUCOES }
  if (!fonte.includes("'__DADOS__'")) throw new Error('a ponte não tem mais o lugar dos dados')
  return fonte.replace("'__DADOS__'", () => JSON.stringify(dados))
}

const TABELA = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
function crc32(b) {
  let c = ~0
  for (const x of b) c = TABELA[(c ^ x) & 255] ^ (c >>> 8)
  return ~c >>> 0
}
const u16 = (...ns) => Buffer.concat(ns.map((n) => Buffer.from([n & 255, (n >>> 8) & 255])))
const u32 = (...ns) => Buffer.concat(ns.map((n) => u16(n & 0xffff, n >>> 16)))

/** Um zip sem compressão (1º/1/2026 em todos os arquivos). */
function zip(arquivos) {
  const HORA = 0
  const DIA = ((2026 - 1980) << 9) | (1 << 5) | 1
  const [corpo, indice] = [[], []]
  let onde = 0
  for (const [nome, dados] of arquivos) {
    const n = Buffer.from(nome)
    // (0x0800 = o nome em UTF-8)
    const ficha = Buffer.concat([u16(20, 0x0800, 0, HORA, DIA), u32(crc32(dados), dados.length, dados.length), u16(n.length, 0)])
    const local = Buffer.concat([u32(0x04034b50), ficha, n, dados])
    indice.push(Buffer.concat([u32(0x02014b50), u16(20), ficha, u16(0, 0, 0), u32(0, onde), n]))
    corpo.push(local)
    onde += local.length
  }
  const fim = Buffer.concat(indice)
  return Buffer.concat([...corpo, fim, u32(0x06054b50), u16(0, 0, arquivos.length, arquivos.length), u32(fim.length, onde), u16(0)])
}

/** Um .tgz sem compressão (o gzip só embrulha). */
function tgz(arquivos) {
  const octal = (n, casas) => n.toString(8).padStart(casas - 1, '0') + '\0'
  const blocos = arquivos.flatMap(([nome, dados]) => {
    const h = Buffer.alloc(512)
    h.write(nome, 0)
    h.write(octal(0o755, 8) + octal(0, 8) + octal(0, 8) + octal(dados.length, 12) + octal(1767225600, 12) + ' '.repeat(8) + '0', 100)
    h.write('ustar\x0000', 257)
    h.write(octal(h.reduce((a, b) => a + b, 0), 7) + ' ', 148)
    return [h, dados, Buffer.alloc((512 - (dados.length % 512)) % 512)]
  })
  const tar = Buffer.concat([...blocos, Buffer.alloc(1024)])
  const partes = [Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 255])]
  for (let i = 0; i < tar.length; i += 0xffff) {
    const p = tar.subarray(i, i + 0xffff)
    partes.push(Buffer.from([i + 0xffff >= tar.length ? 1 : 0]), u16(p.length, ~p.length), p)
  }
  return Buffer.concat([...partes, u32(crc32(tar), tar.length)])
}

/** Os arquivos de public/conexao, pelo nome. */
export function gerar() {
  const programa = Buffer.from(ponte())
  const json = (x) => Buffer.from(JSON.stringify(x, null, 2) + '\n')
  const manifesto = {
    manifest_version: '0.3',
    name: 'zivo',
    display_name: 'Zivo',
    version: PONTE.versao,
    description: DESCRICAO,
    long_description:
      'O editor precisa estar aberto no Chrome ou no Edge, com a conexão ligada em Conexões, no menu do lado. O vídeo não sai do computador: a IA recebe o texto das falas e, só se você liberar, a imagem de um ponto do vídeo. Nada aqui gasta os créditos do Zivo.',
    author: { name: 'Zivo', url: SITE },
    homepage: SITE,
    icon: 'icone.png',
    server: { type: 'node', entry_point: 'server/index.js', mcp_config: { command: 'node', args: ['${__dirname}/server/index.js'], env: {} } },
    tools: FERRAMENTAS.map((f) => ({ name: f.nome, description: f.descricao })),
    // (a página pode mandar outras)
    tools_generated: true,
    keywords: ['vídeo', 'edição', 'legendas', 'motion', 'zivo'],
    compatibility: { platforms: ['darwin', 'win32'], runtimes: { node: '>=18.0.0' } },
  }
  const pacote = { name: 'zivo-mcp', version: PONTE.versao, description: DESCRICAO, homepage: SITE, license: 'UNLICENSED', type: 'module', bin: { zivo: 'zivo.mjs' }, files: ['zivo.mjs'], engines: { node: '>=18' } }
  return {
    'zivo.mcpb': zip([
      ['manifest.json', json(manifesto)],
      ['server/index.js', programa],
      ['icone.png', readFileSync(new URL('conexao/icone.png', import.meta.url))],
    ]),
    'zivo-mcp.tgz': tgz([
      ['package/package.json', json(pacote)],
      ['package/zivo.mjs', programa],
    ]),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(SAIDA, { recursive: true })
  for (const [nome, dados] of Object.entries(gerar())) {
    writeFileSync(new URL(nome, SAIDA), dados)
    console.log('public/conexao/' + nome, Math.round(dados.length / 1024) + ' KB')
  }
}
