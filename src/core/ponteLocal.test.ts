// A ponte das Conexões (scripts/conexao/ponte.mjs), rodando de verdade: de um lado, o programa da IA pela entrada e saída dela; do outro, uma
// página de mentira que faz o que src/editor/conexao.ts faz.
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { FERRAMENTAS, PONTE } from './ponte'

type Msg = Record<string, any> // eslint-disable-line
const { ponte, gerar } = (await import(/* @vite-ignore */ '../../scripts/' + 'gerar-conexao.mjs')) as { ponte: () => string; gerar: () => Record<string, Buffer> }

const SITE = PONTE.sites[0]
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
async function ate<T>(f: () => T | undefined | null | false, ms = 8000): Promise<T> {
  for (const t0 = Date.now(); ; await espera(15)) {
    const x = f()
    if (x) return x
    if (Date.now() - t0 > ms) throw new Error('não aconteceu: ' + f)
  }
}

let pasta = ''
let arq = ''
let porta = 41000 + Math.floor(Math.random() * 8000)
const abertos: ChildProcess[] = []
const paginas: { fechar: () => void }[] = []
beforeAll(() => {
  pasta = mkdtempSync(join(tmpdir(), 'zivo-ponte-'))
  arq = join(pasta, 'zivo.mjs')
  writeFileSync(arq, ponte())
  // (dentro do .mcpb ela roda como CommonJS)
  writeFileSync(join(pasta, 'zivo.cjs'), ponte())
})
beforeEach(() => {
  porta++
})
afterEach(async () => {
  paginas.splice(0).forEach((p) => p.fechar())
  await Promise.all(abertos.splice(0).map((p) => (p.exitCode != null || p.signalCode ? null : new Promise((ok) => (p.once('exit', ok), p.kill())))))
})
vi.setConfig({ testTimeout: 30000 })
afterAll(() => rmSync(pasta, { recursive: true, force: true }))
const ambiente = (x: Record<string, string> = {}) => ({ ...process.env, ZIVO_PORTA: String(porta), ZIVO_ESPERA: '1500', ...x })

/** O programa da IA: escreve pedidos na ponte e guarda tudo o que ela diz. */
function programa({ comum = false, env = {} }: { comum?: boolean; env?: Record<string, string> } = {}) {
  const p = spawn(process.execPath, [comum ? join(pasta, 'zivo.cjs') : arq], { env: ambiente(env) })
  abertos.push(p)
  const ditos: Msg[] = []
  let resto = ''
  p.stdout.setEncoding('utf8').on('data', (d: string) => {
    const l = (resto + d).split('\n')
    resto = l.pop()!
    ditos.push(...l.map((x) => JSON.parse(x) as Msg))
  })
  let n = 0
  const manda = (x: Msg) => void p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...x }) + '\n')
  return {
    p,
    ditos,
    manda,
    pede(method: string, params?: Msg, id: number | string = ++n) {
      manda({ id, method, params })
      return ate(() => ditos.find((m) => m.id === id && ('result' in m || 'error' in m)))
    },
    async abre(nome = 'claude-ai', versao = '2025-06-18') {
      const r = await this.pede('initialize', { protocolVersion: versao, capabilities: {}, clientInfo: { name: nome, version: '1' } })
      manda({ method: 'notifications/initialized' })
      return r.result as Msg
    },
  }
}
const http = (metodo: string, rota: string, headers: Record<string, string>, dados?: unknown) =>
  new Promise<IncomingMessage>((ok, falha) => {
    const r = request({ host: '127.0.0.1', port: porta, method: metodo, path: rota, headers: { 'content-type': 'application/json', ...headers } }, ok)
    r.on('error', falha)
    r.end(dados === undefined ? undefined : JSON.stringify(dados))
  })
/** A página do Zivo. faz = como ela responde a um pedido (null = não responde). */
async function pagina(faz: (m: Msg) => Msg | null = (m) => ({ texto: 'fiz ' + m.nome }), { sessao = 'a', ferramentas = FERRAMENTAS as unknown } = {}) {
  const ouvidos: Msg[] = []
  let caiu = false
  let res!: IncomingMessage
  for (let vez = 0; ; vez++) {
    try {
      res = await http('POST', '/pagina', { origin: SITE }, { sessao, ferramentas })
      break
    } catch (e) {
      if (vez > 60) throw e
      await espera(50)
    }
  }
  expect(res.statusCode).toBe(200)
  expect(res.headers['access-control-allow-origin']).toBe(SITE)
  let resto = ''
  res.setEncoding('utf8').on('data', (d: string) => {
    const l = (resto + d).split('\n')
    resto = l.pop()!
    for (const x of l) {
      const m = JSON.parse(x) as Msg
      ouvidos.push(m)
      if (m.t !== 'pede') continue
      const r = faz(m)
      if (r) void http('POST', '/resposta', { origin: SITE }, { id: m.id, ...r }).then((x) => x.resume())
    }
  })
  res.on('close', () => (caiu = true)).on('error', () => undefined)
  const p = { ouvidos, caiu: () => caiu, fechar: () => res.destroy(), quem: () => ouvidos.filter((m) => m.quem && m.t !== 'pede').at(-1)?.quem.map((q: Msg) => q.nome) as string[] }
  paginas.push(p)
  await ate(() => ouvidos.find((m) => m.t === 'oi'))
  return p
}
const texto = (r: Msg) => r.result.content.at(-1).text as string

describe('com os programas de hoje (initialize)', () => {
  it('apresenta-se, lista as ferramentas e leva um pedido até a página e de volta', async () => {
    const ia = programa()
    expect(await ia.abre()).toMatchObject({ protocolVersion: '2025-06-18', capabilities: { tools: { listChanged: true } }, serverInfo: { name: 'zivo', version: PONTE.versao } })
    const { tools } = (await ia.pede('tools/list')).result
    expect(tools.map((t: Msg) => t.name)).toEqual(FERRAMENTAS.map((f) => f.nome))
    expect(tools[0]).toMatchObject({ title: 'Ver o projeto', annotations: { readOnlyHint: true, openWorldHint: false }, inputSchema: { type: 'object' } })
    const pg = await pagina((m) => ({ texto: 'cortei ' + m.entrada.falas.join(' e ') + ' — ação' }))
    const r = await ia.pede('tools/call', { name: 'cortar_falas', arguments: { falas: [3, 4] } })
    expect(r.result).toEqual({ content: [{ type: 'text', text: 'cortei 3 e 4 — ação' }] })
    expect(pg.ouvidos.find((m) => m.t === 'pede')).toMatchObject({ nome: 'cortar_falas', entrada: { falas: [3, 4] }, quem: { nome: 'claude-ai' } })
    expect(pg.quem()).toEqual(['claude-ai'])
  })
  it('uma versão que ela não conhece: responde com a mais nova que conhece', async () => {
    expect((await programa({ comum: true }).abre('x', '2023-01-01')).protocolVersion).toBe('2025-11-25')
  })
  it('o erro e a imagem voltam como o MCP pede', async () => {
    const ia = programa()
    await ia.abre()
    await pagina((m) => (m.nome === 'ver_quadro' ? { texto: 'a imagem', imagem: 'QUJD' } : { texto: 'não deu', erro: true }))
    expect((await ia.pede('tools/call', { name: 'ver_quadro', arguments: { fala: 1 } })).result.content).toEqual([{ type: 'image', data: 'QUJD', mimeType: 'image/jpeg' }, { type: 'text', text: 'a imagem' }])
    expect((await ia.pede('tools/call', { name: 'desfazer' })).result).toEqual({ content: [{ type: 'text', text: 'não deu' }], isError: true })
    expect((await ia.pede('tools/call', { name: 'explodir' })).error).toMatchObject({ code: -32602 })
    expect((await ia.pede('resources/list')).error).toMatchObject({ code: -32601 })
    expect((await ia.pede('ping')).result).toEqual({})
  })
  it('sem a página, explica como ligar a conexão', async () => {
    const ia = programa({ env: { ZIVO_ESPERA: '300' } })
    await ia.abre()
    const r = await ia.pede('tools/call', { name: 'ver_projeto' })
    expect(r.result.isError).toBe(true)
    expect(texto(r)).toMatch(/ligar a conexão em Conexões/)
  })
  it('a página pode trazer outra lista, e o programa fica sabendo', async () => {
    const ia = programa()
    await ia.abre()
    const nova = [...FERRAMENTAS, { nome: 'dancar', titulo: 'Dançar', descricao: 'Dança.', entrada: { type: 'object', properties: {}, additionalProperties: false } }]
    await pagina(undefined, { ferramentas: nova })
    await ate(() => ia.ditos.find((m) => m.method === 'notifications/tools/list_changed'))
    expect((await ia.pede('tools/list')).result.tools).toHaveLength(FERRAMENTAS.length + 1)
    expect(texto(await ia.pede('tools/call', { name: 'dancar' }))).toBe('fiz dancar')
  })
  it('uma lista estragada não entra', async () => {
    const ia = programa()
    await ia.abre()
    await pagina(undefined, { ferramentas: [{ nome: 'Oi Mundo' }] })
    expect((await ia.pede('tools/list')).result.tools).toHaveLength(FERRAMENTAS.length)
  })
  it('um pedido cancelado não tem resposta, e a página o larga', async () => {
    const ia = programa()
    await ia.abre()
    const pg = await pagina(() => null)
    ia.manda({ id: 'longo', method: 'tools/call', params: { name: 'ver_projeto' } })
    const { id } = await ate(() => pg.ouvidos.find((m) => m.t === 'pede'))
    ia.manda({ method: 'notifications/cancelled', params: { requestId: 'longo' } })
    expect(await ate(() => pg.ouvidos.find((m) => m.t === 'larga'))).toEqual({ t: 'larga', id })
    await ia.pede('ping')
    expect(ia.ditos.some((m) => m.id === 'longo')).toBe(false)
  })
  it('linha que não é JSON não a derruba; ao fechar a entrada, ela vai embora', async () => {
    const ia = programa()
    ia.p.stdin.write('oi\n')
    expect(await ate(() => ia.ditos[0])).toMatchObject({ id: null, error: { code: -32700 } })
    await ia.abre()
    ia.p.stdin.end()
    await ate(() => ia.p.exitCode === 0)
  })
})

describe('com a revisão de 2026-07-28 (sem initialize)', () => {
  const meta = (x: Msg = {}, versao = '2026-07-28') => ({ _meta: { 'io.modelcontextprotocol/protocolVersion': versao, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': { name: 'claude-code', version: '9' } }, ...x })
  it('descobre, lista e chama', async () => {
    const ia = programa()
    const d = (await ia.pede('server/discover', meta())).result
    expect(d).toMatchObject({ resultType: 'complete', capabilities: { tools: { listChanged: true } }, cacheScope: 'public', _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'zivo' } } })
    expect(d.supportedVersions[0]).toBe('2026-07-28')
    expect((await ia.pede('tools/list', meta())).result).toMatchObject({ resultType: 'complete', cacheScope: 'public' })
    const pg = await pagina()
    expect((await ia.pede('tools/call', meta({ name: 'ver_projeto', arguments: {} }))).result).toEqual({ resultType: 'complete', content: [{ type: 'text', text: 'fiz ver_projeto' }] })
    expect(pg.quem()).toEqual(['claude-code'])
  })
  it('recusa uma versão que não conhece, dizendo quais servem', async () => {
    const { error } = await programa().pede('tools/list', meta({}, '2027-01-01'))
    expect(error).toEqual({ code: -32022, message: 'Unsupported protocol version', data: { supported: ['2026-07-28'], requested: '2027-01-01' } })
  })
  it('avisa da lista nova só a quem pediu, com o número do pedido', async () => {
    const ia = programa()
    ia.manda({ id: 77, method: 'subscriptions/listen', params: meta({ notifications: { toolsListChanged: true } }) })
    expect(await ate(() => ia.ditos.find((m) => m.method === 'notifications/subscriptions/acknowledged'))).toMatchObject({ params: { notifications: { toolsListChanged: true }, _meta: { 'io.modelcontextprotocol/subscriptionId': 77 } } })
    await pagina(undefined, { ferramentas: FERRAMENTAS.slice(1) })
    expect(await ate(() => ia.ditos.find((m) => m.method === 'notifications/tools/list_changed'))).toMatchObject({ params: { _meta: { 'io.modelcontextprotocol/subscriptionId': 77 } } })
    expect(ia.ditos.filter((m) => m.method === 'notifications/tools/list_changed')).toHaveLength(1)
  })
})

describe('quem entra pela porta', () => {
  it('só a página do Zivo, e só por este endereço', async () => {
    const ia = programa()
    await ia.abre()
    const codigo = async (metodo: string, rota: string, h: Record<string, string>) => {
      const r = await http(metodo, rota, h, metodo === 'POST' ? {} : undefined)
      r.destroy()
      return [r.statusCode, r.headers['access-control-allow-origin']]
    }
    await ate(() => true)
    for (const h of [{ origin: 'https://malvado.com' }, {}, { origin: 'null' }, { origin: SITE + '.malvado.com' }]) expect(await codigo('POST', '/pagina', h as Record<string, string>)).toEqual([403, undefined])
    expect(await codigo('OPTIONS', '/pagina', { origin: 'https://malvado.com' })).toEqual([403, undefined])
    expect(await codigo('OPTIONS', '/pagina', { origin: SITE })).toEqual([204, SITE])
    expect(await codigo('POST', '/pagina', { origin: SITE, host: 'malvado.com:' + porta })).toEqual([403, undefined])
    // (os caminhos das outras pontes não são para navegadores)
    expect(await codigo('GET', '/ponte/ola', { origin: SITE, 'x-zivo-ponte': '1' })).toEqual([403, undefined])
    expect(await codigo('GET', '/ponte/ola', {})).toEqual([403, undefined])
    expect((await codigo('GET', '/ponte/ola', { 'x-zivo-ponte': '1' }))[0]).toBe(200)
  })
  it('a última página aberta assume; se ela recarrega no meio de um pedido, a IA fica sabendo', async () => {
    const ia = programa()
    await ia.abre()
    const a = await pagina(() => null, { sessao: 'a' })
    const indo = ia.pede('tools/call', { name: 'ver_projeto' })
    await ate(() => a.ouvidos.find((m) => m.t === 'pede'))
    const b = await pagina((m) => ({ texto: 'b: ' + m.nome }), { sessao: 'b' })
    expect(texto(await indo)).toMatch(/mudou no meio do pedido/)
    await ate(() => a.ouvidos.find((m) => m.t === 'outra') && a.caiu())
    expect(texto(await ia.pede('tools/call', { name: 'ver_projeto' }))).toBe('b: ver_projeto')
    // (a mesma página voltando depois de uma queda não perde o que estava fazendo)
    expect(b.ouvidos.some((m) => m.t === 'outra')).toBe(false)
  })
})

describe('mais de um programa ao mesmo tempo', () => {
  it('o segundo passa pela ponte do primeiro e assume quando ele fecha', async () => {
    const um = programa()
    await um.abre('claude-ai')
    const pg = await pagina((m) => ({ texto: m.quem.nome + ' ' + m.nome }))
    const dois = programa()
    await dois.abre('cursor-vscode')
    expect(texto(await dois.pede('tools/call', { name: 'ver_projeto' }))).toBe('cursor-vscode ver_projeto')
    await ate(() => pg.quem().length === 2)
    expect(pg.quem()).toEqual(['claude-ai', 'cursor-vscode'])
    um.p.stdin.end()
    await ate(() => pg.caiu())
    const volta = await pagina((m) => ({ texto: 'de novo, ' + m.quem.nome }))
    expect(texto(await dois.pede('tools/call', { name: 'ver_projeto' }))).toBe('de novo, cursor-vscode')
    expect(volta.quem()).toEqual(['cursor-vscode'])
  })
  it('a lista da página chega aos dois', async () => {
    const um = programa()
    await um.abre('claude-ai')
    const dois = programa()
    await dois.abre('cursor-vscode')
    await dois.pede('tools/list')
    await pagina(undefined, { ferramentas: FERRAMENTAS.slice(2) })
    await ate(() => dois.ditos.find((m) => m.method === 'notifications/tools/list_changed'))
    expect((await dois.pede('tools/list')).result.tools).toHaveLength(FERRAMENTAS.length - 2)
  })
  it('com a porta ocupada por outra coisa, explica', async () => {
    const { createServer } = await import('node:http')
    const s = createServer((_q, r) => r.end('oi'))
    await new Promise<void>((ok) => s.listen(porta, '127.0.0.1', ok))
    const ia = programa()
    await ia.abre()
    expect(texto(await ia.pede('tools/call', { name: 'ver_projeto' }))).toMatch(/está ocupada por outro programa/)
    s.closeAllConnections()
    await new Promise((ok) => s.close(ok))
  })
})

describe('no terminal', () => {
  const roda = (args: string[], entrada = '') =>
    new Promise<{ codigo: number | null; saida: string; erro: string }>((ok) => {
      const p = spawn(process.execPath, [arq, ...args], { env: ambiente() })
      abertos.push(p)
      let [saida, erro] = ['', '']
      p.stdout.setEncoding('utf8').on('data', (d: string) => (saida += d))
      p.stderr.setEncoding('utf8').on('data', (d: string) => (erro += d))
      p.on('close', (codigo) => ok({ codigo, saida, erro }))
      p.stdin.end(entrada)
    })
  it('ajuda, lista e explica cada ferramenta sem precisar do editor', async () => {
    const [a, b, c] = await Promise.all([roda(['ajuda']), roda(['ferramentas']), roda(['cortar_falas', 'ajuda'])])
    expect(a.saida).toMatch(/zivo cortar_falas falas=3,4/)
    expect(b.saida.split('\n').filter((l) => /^[a-z_]+ /.test(l))).toHaveLength(FERRAMENTAS.length)
    expect(c.saida).toMatch(/falas \(lista\)/)
    expect([a.codigo, b.codigo, c.codigo]).toEqual([0, 0, 0])
  })
  it('pede com campo=valor, com JSON e pela entrada', async () => {
    const pedidos: Msg[] = []
    // (a página procura a ponte de tempos em tempos)
    const espia = async () => {
      const p = await pagina((m) => (pedidos.push(m), m.nome === 'desfazer' ? { texto: 'nada', erro: true } : m.nome === 'ver_quadro' ? { texto: 'veja', imagem: 'QUJD' } : { texto: 'feito' }))
      await ate(() => p.caiu())
    }
    const vez = async (args: string[], entrada?: string) => (await Promise.all([roda(args, entrada), espia()]))[0]
    expect(await vez(['cortar_falas', 'falas=3,4', 'devolver=sim'])).toEqual({ codigo: 0, saida: 'feito\n', erro: '' })
    expect(pedidos[0]).toMatchObject({ nome: 'cortar_falas', entrada: { falas: '3,4', devolver: 'sim' }, quem: { nome: 'terminal' } })
    await vez(['ver_opcoes', '{"tema":"sons"}'])
    expect(pedidos[1].entrada).toBe('{"tema":"sons"}')
    await vez(['criar_motions', '-'], '\uFEFF{"motions":[]}')
    expect(pedidos[2].entrada).toBe('{"motions":[]}')
    expect(await vez(['desfazer'])).toEqual({ codigo: 1, saida: '', erro: 'nada\n' })
    const foto = (await vez(['ver_quadro', 'fala=1'])).saida.trim().split('\n')
    expect(readFileSync(foto[1], 'utf8')).toBe('ABC')
    rmSync(foto[1])
  })
  it('um argumento solto é explicado', async () => {
    expect(await roda(['cortar_falas', '3'])).toMatchObject({ codigo: 1, erro: expect.stringMatching(/campo=valor/) })
  })
})

describe('os pacotes', () => {
  it('os de public/conexao estão em dia (npm run conexao)', () => {
    for (const [nome, dados] of Object.entries(gerar())) expect(readFileSync(new URL('../../public/conexao/' + nome, import.meta.url)).equals(dados), nome).toBe(true)
  })
  it('o manifesto da extensão tem o que o Claude pede', () => {
    const z = gerar()['zivo.mcpb'].toString('latin1')
    // (o manifesto começa depois do nome dele: antes vêm bytes do zip, que às vezes incluem um "{")
    const m = JSON.parse(Buffer.from(z.slice(z.indexOf('{', z.indexOf('manifest.json')), z.indexOf('PK\x03\x04', 4)), 'latin1').toString('utf8')) as Msg
    expect(m).toMatchObject({ manifest_version: '0.3', name: 'zivo', version: PONTE.versao, server: { type: 'node', entry_point: 'server/index.js' } })
    expect(m.description.length).toBeLessThan(200)
    expect(m.tools).toHaveLength(FERRAMENTAS.length)
  })
})
