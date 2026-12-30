#!/usr/bin/env node
// A ponte das Conexões do Zivo: roda no computador da pessoa e leva os pedidos da IA dela (Claude, Cursor, VS Code…) até o editor aberto no
// navegador, e as respostas de volta. Nada passa por um servidor nosso.
//
//   a IA  <- MCP, pela entrada e saída deste programa ->  a ponte  <- http://127.0.0.1:47329 ->  a página do Zivo
//
// É um arquivo só, sem dependências, que serve como módulo (.mjs) e como CommonJS (o .js de dentro do .mcpb): por isso não há import no topo.
// A lista de ferramentas é a de src/core/ponte.ts, posta aqui por scripts/gerar-conexao.mjs (`npm run conexao`); a página manda a dela ao se
// conectar, e uma ferramenta nova não pede outra instalação.
//
// Com argumentos, é um comando de terminal (`zivo ajuda`). Para testes: ZIVO_PORTA, ZIVO_SITE (mais uma página aceita) e ZIVO_ESPERA (ms).
const DADOS = '__DADOS__'

async function principal() {
  const { createServer, request } = await import('node:http')
  const { StringDecoder } = await import('node:string_decoder')
  const { versao: VERSAO, instrucoes: INSTRUCOES } = DADOS
  const PORTA = Number(process.env.ZIVO_PORTA) || DADOS.porta
  const SITES = [...DADOS.sites, ...(process.env.ZIVO_SITE ? [process.env.ZIVO_SITE] : [])]
  /** Quanto se espera a página aparecer. (ela procura a ponte a cada poucos segundos) */
  const ESPERA_PAGINA = Number(process.env.ZIVO_ESPERA) || 8000
  /** Quanto se espera a resposta dela. (os programas costumam desistir em 60 s) */
  const ESPERA_RESPOSTA = 50000
  const MB = 1024 * 1024

  const erro = (texto) => ({ texto, erro: true })
  const SEM_PAGINA = erro(
    'O editor do Zivo não está conectado. Peça para a pessoa abrir o projeto em ' + SITES[0] + '/editor, no Chrome ou no Edge, e ligar a conexão em Conexões, no menu do lado. Depois, tente de novo.',
  )
  const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms))

  // ---------- quem está conectado ----------

  /** O programa da IA que abriu esta ponte, como ele se apresenta. */
  let eu = null
  const MINHA = process.pid + '-' + Date.now()
  let ferramentas = DADOS.ferramentas
  let aoMudarLista = () => {}
  function trocarLista(nova) {
    const certa = Array.isArray(nova) && nova.length > 0 && nova.length < 200 && nova.every((f) => /^[a-z][a-z_]{1,60}$/.test(f?.nome) && typeof f.descricao === 'string' && f.entrada?.type === 'object')
    if (!certa || JSON.stringify(nova) === JSON.stringify(ferramentas)) return
    ferramentas = nova
    for (const r of outras.keys()) mandar(r, { t: 'ferramentas', ferramentas })
    aoMudarLista()
  }

  // Cada programa abre a ponte dele, mas a porta é uma só: a primeira fica com ela e as outras passam os pedidos por ela. Se a primeira fechar,
  // outra assume e a página se conecta de novo sozinha.
  let servidor = null
  /** O fio com a ponte que tem a porta, quando não é esta. */
  let fio = null
  let problema = null
  let fechando = false
  /** A página conectada: a última que apareceu. */
  let pagina = null
  /** As outras pontes: { de: qual é, quem: o programa dela }. */
  const outras = new Map()
  /** Os pedidos que a página ainda não respondeu. */
  const esperando = new Map()
  let proximo = 1

  const mandar = (res, x) => res.write(JSON.stringify(x) + '\n')
  /** Uma resposta que fica aberta: cada linha é um recado. */
  function manterAberta(res) {
    res.on('error', () => {})
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' })
  }
  const quem = () => [...new Map([eu, ...[...outras.values()].map((o) => o.quem)].filter(Boolean).map((q) => [q.nome, q])).values()]
  const avisarQuem = () => pagina && mandar(pagina.res, { t: 'quem', quem: quem() })

  // ---------- a página ----------

  function entrar(res, { sessao, ferramentas: dela }) {
    const antes = pagina
    pagina = { res, sessao }
    if (antes) {
      if (antes.sessao !== sessao) mandar(antes.res, { t: 'outra' })
      antes.res.end()
    }
    // (a página de antes foi fechada ou recarregada com um pedido no meio)
    for (const [id, p] of esperando) if (p.sessao !== sessao) responder(id, erro('A página do Zivo mudou no meio do pedido. Veja em ver_projeto o que chegou a ser feito.'))
    res.on('close', () => {
      if (pagina?.res !== res) return
      pagina = null
      setTimeout(() => {
        if (!pagina) for (const id of esperando.keys()) responder(id, erro('A página do Zivo foi fechada no meio do pedido.'))
      }, ESPERA_PAGINA).unref()
    })
    trocarLista(dela)
    mandar(res, { t: 'oi', versao: VERSAO, quem: quem() })
  }
  function responder(id, r) {
    const p = esperando.get(id)
    if (!p) return
    esperando.delete(id)
    clearTimeout(p.fim)
    p.ok(r)
  }
  async function pedirAPagina(nome, entrada, de, sinal) {
    for (const t0 = Date.now(); !pagina; await pausa(100)) if (Date.now() - t0 > ESPERA_PAGINA || sinal?.aborted) return SEM_PAGINA
    const id = proximo++
    const { res, sessao } = pagina
    return new Promise((ok) => {
      const fim = setTimeout(() => responder(id, erro('O editor ainda está fazendo isso. Espere um pouco e veja em ver_projeto como ficou.')), ESPERA_RESPOSTA)
      esperando.set(id, { ok, fim, sessao })
      sinal?.addEventListener('abort', () => {
        if (esperando.has(id) && pagina) mandar(pagina.res, { t: 'larga', id })
        responder(id, erro('O pedido foi cancelado.'))
      })
      mandar(res, { t: 'pede', id, nome, entrada, quem: de })
    })
  }

  // ---------- a porta ----------

  async function corpo(req, max) {
    const partes = []
    let n = 0
    for await (const p of req) {
      if ((n += p.length) > max) throw new Error('grande demais')
      partes.push(p)
    }
    return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')
  }
  async function atenderHttp(req, res) {
    const fecha = (codigo) => res.writeHead(codigo).end()
    const { origin, host } = req.headers
    // (um site que apontasse o endereço dele para este computador chegaria com outro Host)
    if (host !== '127.0.0.1:' + PORTA && host !== 'localhost:' + PORTA) return fecha(403)
    const rota = req.method + ' ' + req.url

    // as outras pontes (nunca um navegador: ele manda Origin)
    if (req.url.startsWith('/ponte/')) {
      if (origin || req.headers['x-zivo-ponte'] !== '1') return fecha(403)
      if (rota === 'GET /ponte/ola') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ zivo: VERSAO }))
      if (rota === 'POST /ponte/viva') {
        const dela = await corpo(req, MB)
        manterAberta(res)
        outras.set(res, dela)
        res.on('close', () => {
          outras.delete(res)
          avisarQuem()
        })
        mandar(res, { t: 'ferramentas', ferramentas })
        return avisarQuem()
      }
      if (rota === 'POST /ponte/nome') {
        const { de, quem: dela } = await corpo(req, MB)
        for (const o of outras.values()) if (o.de === de) o.quem = dela
        avisarQuem()
        return fecha(204)
      }
      if (rota === 'POST /ponte/chamar') {
        const { nome, entrada, quem: de } = await corpo(req, 4 * MB)
        const saiu = new AbortController()
        res.on('close', () => saiu.abort())
        const r = await pedirAPagina(String(nome), entrada, de, saiu.signal)
        return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(r))
      }
      return fecha(404)
    }

    // a página: só a do Zivo
    if (!SITES.includes(origin)) return fecha(403)
    res.setHeader('access-control-allow-origin', origin)
    res.setHeader('vary', 'Origin')
    if (req.method === 'OPTIONS') {
      return res
        .writeHead(204, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-allow-private-network': 'true', 'access-control-max-age': '600' })
        .end()
    }
    if (rota === 'POST /pagina') {
      const dados = await corpo(req, MB)
      manterAberta(res)
      return entrar(res, dados)
    }
    if (rota === 'POST /resposta') {
      const { id, texto, imagem, erro: ruim } = await corpo(req, 8 * MB)
      responder(id, { texto: String(texto ?? ''), ...(typeof imagem === 'string' && { imagem }), ...(ruim && { erro: true }) })
      return fecha(204)
    }
    fecha(404)
  }

  /** Um pedido para a ponte que tem a porta. */
  function aOutra(metodo, rota, dados, aoResponder, sinal) {
    return new Promise((ok, falha) => {
      const req = request({ host: '127.0.0.1', port: PORTA, method: metodo, path: rota, headers: { 'x-zivo-ponte': '1', 'content-type': 'application/json' }, signal: sinal }, (res) => (res.statusCode < 300 ? ok(aoResponder(res, req)) : (res.resume(), falha(new Error('resposta ' + res.statusCode)))))
      req.on('error', falha)
      req.end(dados && JSON.stringify(dados))
    })
  }
  const inteira = async (res) => {
    const partes = []
    for await (const p of res) partes.push(p)
    return JSON.parse(Buffer.concat(partes).toString('utf8'))
  }
  /** Cada linha que chega, até a conexão cair. */
  async function linhas(de, faz) {
    const dec = new StringDecoder('utf8')
    let resto = ''
    for await (const p of de) {
      const l = (resto + dec.write(p)).split('\n')
      resto = l.pop()
      for (const x of l) if (x.trim()) faz(x)
    }
  }

  function ouvirPorta() {
    return new Promise((ok) => {
      const s = createServer((req, res) => void atenderHttp(req, res).catch(() => (res.headersSent ? res.end() : res.writeHead(400).end())))
      s.on('error', () => ok(null))
      s.listen(PORTA, '127.0.0.1', () => ok(s))
    })
  }
  /** Fica com a porta ou, se outra ponte já está nela, liga-se a ela. */
  async function ligar() {
    if (fechando) return
    servidor = await ouvirPorta()
    if (servidor) {
      problema = null
      return
    }
    try {
      await aOutra('GET', '/ponte/ola', null, inteira, AbortSignal.timeout(3000)).then((x) => {
        if (!x.zivo) throw new Error('não é a ponte')
      })
      await abrirFio()
      problema = null
    } catch {
      problema = erro('A porta ' + PORTA + ' deste computador está ocupada por outro programa, e a conexão com o Zivo precisa dela. Peça para a pessoa reiniciar o computador e abrir a conexão de novo.')
      void pausa(3000).then(ligar)
    }
  }
  /** A ponte da porta fica sabendo que esta existe; quando o fio cai, a porta está livre. */
  async function abrirFio() {
    const dito = eu
    await aOutra('POST', '/ponte/viva', { de: MINHA, quem: eu }, (res, req) => {
      const este = (fio = req)
      if (eu !== dito) dizerNome()
      const caiu = () => {
        if (fio !== este) return
        fio = null
        void pausa(Math.random() * 300).then(ligar)
      }
      linhas(res, (l) => {
        const x = JSON.parse(l)
        if (x.t === 'ferramentas') trocarLista(x.ferramentas)
      }).then(caiu, caiu)
    })
  }
  /** Agora se sabe que programa é: as telas passam a mostrar o nome dele. */
  function conhecer(info) {
    const nome = String(info?.name ?? '').slice(0, 60)
    if (!nome || nome === eu?.nome) return
    eu = { nome, titulo: String(info.title ?? '').slice(0, 60) }
    if (fio) dizerNome()
    else avisarQuem()
  }
  const dizerNome = () => void aOutra('POST', '/ponte/nome', { de: MINHA, quem: eu }, (res) => res.resume()).catch(() => {})

  let pronta = null
  const conectar = () => (pronta ??= ligar())
  setInterval(() => {
    for (const r of [pagina?.res, ...outras.keys()]) if (r) mandar(r, { t: 'bip' })
  }, 10000).unref()

  /** Pede uma ferramenta ao editor. */
  async function chamar(nome, entrada, sinal) {
    await conectar()
    for (let vez = 0; ; vez++) {
      if (servidor) return pedirAPagina(nome, entrada, eu, sinal)
      if (problema) return problema
      try {
        return await aOutra('POST', '/ponte/chamar', { nome, entrada, quem: eu }, inteira, sinal)
      } catch {
        // (a ponte da porta fechou agora: esta, ou outra, assume)
        if (sinal?.aborted) return erro('O pedido foi cancelado.')
        if (vez > 8) return SEM_PAGINA
        await pausa(400)
      }
    }
  }

  function sair(codigo = 0) {
    if (fechando) return
    fechando = true
    for (const r of [pagina?.res, ...outras.keys()]) r?.end()
    fio?.destroy()
    servidor?.close()
    setTimeout(() => process.exit(codigo), 30)
  }

  // ---------- no terminal ----------

  const AJUDA = `Zivo ${VERSAO} · liga a sua IA (ou o terminal) ao editor de vídeo aberto no navegador.

  zivo ferramentas                          o que dá para pedir
  zivo <ferramenta> [campo=valor …]         pede uma: zivo cortar_falas falas=3,4
  zivo <ferramenta> '{"campo": …}'          o mesmo, em JSON
  zivo <ferramenta> -                       lê o JSON da entrada: zivo criar_motions - < motions.json

O editor precisa estar aberto no Chrome ou no Edge, com a conexão ligada em Conexões, no menu do lado.
Sem nenhum argumento, é o servidor MCP que o programa da IA abre sozinho.`

  function tipoCurto(e) {
    return e.enum ? e.enum.join(' | ') : e.type === 'array' ? 'lista' : e.type === 'object' ? 'objeto' : e.type === 'boolean' ? 'true | false' : e.type === 'string' ? 'texto' : 'número'
  }
  function ajudaDe(f) {
    const campos = Object.entries(f.entrada.properties ?? {}).map(([k, e]) => '  ' + (k + ' (' + tipoCurto(e) + (f.entrada.required?.includes(k) ? '' : ', opcional') + ')').padEnd(34) + ' ' + (e.description ?? ''))
    return [f.nome + ': ' + f.descricao, ...campos].join('\n')
  }
  async function terminal([nome, ...resto]) {
    const f = ferramentas.find((x) => x.nome === nome)
    if (/^(--?h(elp)?|ajuda)$/.test(nome)) return console.log(AJUDA)
    if (/^(--?v(ersion)?|versao)$/.test(nome)) return console.log(VERSAO)
    if (nome === 'ferramentas') return console.log(ferramentas.map((x) => x.nome.padEnd(20) + ' ' + x.titulo).join('\n') + '\n\nOs campos de uma: zivo <ferramenta> ajuda')
    if (f && resto[0] === 'ajuda') return console.log(ajudaDe(f))
    let entrada = {}
    if (resto[0] === '-') {
      const partes = []
      for await (const p of process.stdin) partes.push(p)
      entrada = Buffer.concat(partes).toString('utf8').replace(/^\uFEFF/, '')
    } else if (resto[0]?.trim().startsWith('{')) entrada = resto.join(' ')
    else {
      const solto = resto.find((x) => !x.includes('='))
      if (solto !== undefined) {
        console.error('Escreva campo=valor: não entendi "' + solto + '".')
        return 1
      }
      entrada = Object.fromEntries(resto.map((x) => [x.slice(0, x.indexOf('=')).trim(), x.slice(x.indexOf('=') + 1)]))
    }
    eu = { nome: 'terminal', titulo: 'Terminal' }
    const r = await chamar(nome, entrada)
    if (r.imagem) {
      const { writeFileSync } = await import('node:fs')
      const { tmpdir } = await import('node:os')
      const { join } = await import('node:path')
      const arq = join(tmpdir(), 'zivo-quadro-' + Date.now() + '.jpg')
      writeFileSync(arq, Buffer.from(r.imagem, 'base64'))
      r.texto += '\n' + arq
    }
    ;(r.erro ? console.error : console.log)(r.texto)
    return r.erro ? 1 : 0
  }

  // ---------- MCP ----------

  // A revisão nova não tem aperto de mão: cada pedido diz a versão dele. As de antes começam com initialize. Os programas usam uma ou outra.
  const NOVA = '2026-07-28'
  const ANTIGAS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
  const META = 'io.modelcontextprotocol/'
  const servidorInfo = { name: 'zivo', title: 'Zivo', version: VERSAO }
  const capabilities = { tools: { listChanged: true } }
  class Falha extends Error {
    constructor(code, message, data) {
      super(message)
      Object.assign(this, { code, data })
    }
  }
  const dizer = (x) => process.stdout.write(JSON.stringify(x) + '\n')
  /** Os pedidos em andamento, que o programa pode cancelar. */
  const indo = new Map()
  /** Quem pediu para saber quando a lista muda (revisão nova). */
  const assinaturas = new Set()
  let antiga = false
  aoMudarLista = () => {
    const method = 'notifications/tools/list_changed'
    if (antiga) dizer({ jsonrpc: '2.0', method })
    for (const id of assinaturas) dizer({ jsonrpc: '2.0', method, params: { _meta: { [META + 'subscriptionId']: id } } })
  }
  const paraMcp = (f) => ({
    name: f.nome,
    title: f.titulo,
    description: f.descricao,
    inputSchema: f.entrada,
    annotations: { title: f.titulo, readOnlyHint: !!f.le, ...(!f.le && { destructiveHint: false }), openWorldHint: false },
  })

  async function resposta({ id, method, params = {} }) {
    const meta = params._meta ?? {}
    const versao = meta[META + 'protocolVersion']
    const nova = versao !== undefined
    if (nova && versao !== NOVA) throw new Falha(-32022, 'Unsupported protocol version', { supported: [NOVA], requested: versao })
    if (nova) conhecer(meta[META + 'clientInfo'])
    const completa = nova ? { resultType: 'complete' } : {}
    switch (method) {
      case 'initialize':
        antiga = true
        conhecer(params.clientInfo)
        return { protocolVersion: ANTIGAS.includes(params.protocolVersion) ? params.protocolVersion : ANTIGAS[0], capabilities, serverInfo: servidorInfo, instructions: INSTRUCOES }
      case 'server/discover':
        if (!nova) throw new Falha(-32602, 'Missing ' + META + 'protocolVersion in _meta')
        return { ...completa, supportedVersions: [NOVA, ...ANTIGAS], capabilities, _meta: { [META + 'serverInfo']: servidorInfo }, instructions: INSTRUCOES, ttlMs: 3600000, cacheScope: 'public' }
      case 'ping':
        return {}
      case 'tools/list':
        return { ...completa, tools: ferramentas.map(paraMcp), ...(nova && { ttlMs: 60000, cacheScope: 'public' }) }
      case 'tools/call': {
        if (!ferramentas.some((f) => f.nome === params.name)) throw new Falha(-32602, 'Unknown tool: ' + params.name)
        const r = await chamar(params.name, params.arguments ?? {}, indo.get(id).signal)
        const content = [...(r.imagem ? [{ type: 'image', data: r.imagem, mimeType: 'image/jpeg' }] : []), { type: 'text', text: r.texto }]
        return { ...completa, content, ...(r.erro && { isError: true }) }
      }
      case 'subscriptions/listen': {
        const quer = !!params.notifications?.toolsListChanged
        dizer({ jsonrpc: '2.0', method: 'notifications/subscriptions/acknowledged', params: { _meta: { [META + 'subscriptionId']: id }, notifications: quer ? { toolsListChanged: true } : {} } })
        if (quer) assinaturas.add(id)
        // (fica aberta até o programa cancelar)
        return new Promise(() => {})
      }
      default:
        throw new Falha(-32601, 'Method not found: ' + method)
    }
  }
  async function atender(msg) {
    if (!msg || typeof msg !== 'object') return dizer({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } })
    const { id, method, params } = msg
    if (method === 'notifications/cancelled') {
      indo.get(params?.requestId)?.abort()
      indo.delete(params?.requestId)
      assinaturas.delete(params?.requestId)
      return
    }
    // (as outras notificações, e respostas a pedidos que nunca fazemos)
    if (id === undefined || id === null || typeof method !== 'string') return
    const ctl = new AbortController()
    indo.set(id, ctl)
    let saida
    try {
      saida = { result: await resposta(msg) }
    } catch (e) {
      saida = { error: { code: e.code ?? -32603, message: e.message, ...(e.data && { data: e.data }) } }
    }
    // (a um pedido cancelado não se responde)
    if (indo.get(id) !== ctl) return
    indo.delete(id)
    dizer({ jsonrpc: '2.0', id, ...saida })
  }

  if (process.argv.length > 2) {
    const codigo = await terminal(process.argv.slice(2))
    return sair(codigo ?? 0)
  }
  if (process.stdin.isTTY) {
    console.log(AJUDA)
    return sair(0)
  }
  void conectar()
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => sair(0))
  process.stdout.on('error', () => sair(0))
  await linhas(process.stdin, (l) => {
    let msg
    try {
      msg = JSON.parse(l)
    } catch {
      return dizer({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
    }
    for (const m of Array.isArray(msg) ? msg : [msg]) void atender(m)
  })
  // (a entrada fechou: o programa da IA foi embora)
  sair(0)
}

principal().catch((e) => {
  console.error('Zivo:', e)
  process.exit(1)
})
