// Os templates dos motions (no código, "kits"): a ficha (dos prontos e a que a IA monta) é sempre válida, e o texto sempre se lê.
import { describe, expect, it } from 'vitest'
import { ajustarKit, arranjoDe, brilho, contraste, coresMo, coresNoPar, coresVivas, filtrarKits, GRUPOS_KIT, HEX, KIT_PADRAO, kitComTexto, kitDaIA, kitGuardado, KITS, OPCOES_KIT, parVivo, terceiraCor, tresVivas, type CoresKit, type FichaKit } from './kits'
import type { DesenhoLivre } from './motionLivre'

const FONTES = new Set(['anton', 'inter', 'jersey', 'pixelify', 'fredoka', ...KITS.flatMap((k) => Object.values(k.fontes))])
const PARTES = Object.keys(OPCOES_KIT) as (keyof typeof OPCOES_KIT)[]
const daIA = (o: object = {}) => ({
  nome: 'Feira Verde', descricao: 'Verde escuro e creme', cores: { fundo: '#12372a', tinta: '#fbf6e4', destaque: '#ffb52e', destaque2: '#7bd389', extra: '#e4572e' },
  fontes: { titulo: 'fredoka', texto: 'inter', detalhe: 'inter' }, pesos: { titulo: 700, texto: 500, detalhe: 700 }, caixa: false, esp: -0.01, raio: 30, traco: 0, opaco: 1,
  placa: 'solida', entrada: 'mola', enfase: 'sublinha', selo: 'pilula', marca: 'disco', grafico: 'macio', letra: 'camadas', textura: 'grao', saida: 'encolhe', som: 'pop', tiras: false, soltos: true, quadros: 0, ...o,
})
const kit = (o: object = {}) => kitDaIA(daIA(o), 'ia:1', FONTES)!

describe('os templates prontos', () => {
  it('são mais de 50, e nenhum é outro só com as cores trocadas: cada um tem a sua placa', () => {
    expect(KITS.length).toBeGreaterThanOrEqual(50)
    for (const p of ['placa', 'id', 'n', 'desc'] as const) expect(new Set(KITS.map((k) => k[p])).size, p).toBe(KITS.length)
    expect(new Set(KITS.map((k) => k.placa))).toEqual(new Set(OPCOES_KIT.placa))
    expect(KITS.some((k) => k.id === KIT_PADRAO)).toBe(true)
  })
  it('todos estão num estilo da galeria, e nenhum estilo está vazio', () => {
    for (const k of KITS) expect(GRUPOS_KIT.map(([g]) => g), k.id).toContain(k.grupo)
    for (const [g, n] of GRUPOS_KIT) expect(KITS.filter((k) => k.grupo === g).length, n).toBeGreaterThanOrEqual(5)
  })
  it('cada opção é usada em algum deles, e as placas novas se arrumam como uma das doze primeiras', () => {
    // (as texturas e as saídas que sobram são só para os que a IA cria)
    for (const p of PARTES) if (p !== 'textura' && p !== 'saida') expect(new Set(KITS.map((k) => k[p] as string)), p).toEqual(new Set(OPCOES_KIT[p] as readonly string[]))
    for (const p of OPCOES_KIT.placa) expect(arranjoDe(arranjoDe(p))).toBe(arranjoDe(p))
  })
  it.each(KITS.map((k) => [k.n, k] as const))('%s: as opções existem e o texto se lê sobre o fundo', (_, k) => {
    for (const p of PARTES) expect(OPCOES_KIT[p], p).toContain(k[p])
    for (const c of Object.values(k.cores)) expect(c).toMatch(HEX)
    expect(contraste(k.cores.tinta, k.cores.fundo)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('a galeria', () => {
  const ids = (ks: FichaKit[]) => ks.map((k) => k.id)
  it('mostra um estilo por vez, ou todos', () => {
    expect(filtrarKits(KITS, null)).toEqual(KITS)
    const luz = filtrarKits(KITS, 'luz')
    expect(luz.length).toBeGreaterThan(0)
    expect(luz.every((k) => k.grupo === 'luz')).toBe(true)
  })
  it('a busca olha em todos os estilos: nome, descrição e estilo, sem ligar para acento nem maiúscula', () => {
    expect(ids(filtrarKits(KITS, 'luz', 'manga'))).toEqual(['manga'])
    expect(ids(filtrarKits(KITS, null, ' JORNAL '))).toContain('jornal')
    expect(ids(filtrarKits(KITS, null, 'retro')).length).toBeGreaterThanOrEqual(filtrarKits(KITS, 'retro').length)
    expect(filtrarKits(KITS, null, 'papel tesoura').every((k) => /papel/i.test(k.desc + 'papel'))).toBe(true)
    expect(ids(filtrarKits(KITS, null, 'cartões aplicativo'))).toEqual(['painel'])
    expect(filtrarKits(KITS, null, 'xyz')).toEqual([])
  })
  it('acha também os da pessoa, que não têm estilo', () => {
    expect(filtrarKits([kit()], null, 'feira')).toHaveLength(1)
    expect(filtrarKits([kit()], 'luz')).toHaveLength(0)
  })
})

describe('as cores do desenho', () => {
  // números sempre iguais: paletas de todo tipo, também as que não combinam
  let s = 7
  const ao = () => (s = (s * 16807) % 2147483647) / 2147483647
  const cor = () => '#' + Array.from({ length: 3 }, () => Math.floor(ao() * 256).toString(16).padStart(2, '0')).join('')
  it('de qualquer paleta, os destaques e os textos se leem', () => {
    for (let i = 0; i < 400; i++) {
      const cores: CoresKit = { fundo: cor(), tinta: cor(), destaque: cor(), destaque2: cor(), extra: cor() }
      const k = kit({ cores })
      const c = coresMo(k.cores)
      const onde = JSON.stringify(cores)
      // (num fundo de meio-tom, o branco vale mais que o preto: é o que uma marca usa)
      expect(contraste(k.cores.tinta, k.cores.fundo), onde).toBeGreaterThanOrEqual(3.6)
      for (const x of [c.realce, c.realce2, ...c.gradTexto]) expect(contraste(x, k.cores.fundo), onde + ' ' + x).toBeGreaterThanOrEqual(3)
      expect(contraste(c.sobre, k.cores.destaque), onde).toBeGreaterThanOrEqual(3)
      expect(contraste(c.sobre2, k.cores.destaque2), onde).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('as duas cores vivas do template (abertura, encerramento e legendas)', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const distancia = (a: string, b: string) => rgb(a).reduce((s, x, i) => s + Math.abs(x - rgb(b)[i]), 0)
  it.each(KITS.map((k) => [k.n, k] as const))('%s: duas cores diferentes, e a segunda aparece no escuro', (_, k) => {
    const [a, b] = coresVivas(k.cores)
    expect([a, b].every((c) => HEX.test(c))).toBe(true)
    expect(distancia(a, b)).toBeGreaterThan(60)
    expect(contraste(b, '#0b0a12')).toBeGreaterThanOrEqual(3)
  })
  it('um destaque cinza dá lugar à cor que o template tem no fundo', () => {
    // (Cinético: fundo verde-limão, destaque quase preto)
    const { cores } = KITS.find((k) => k.id === 'cinetico')!
    const [a] = coresVivas(cores)
    expect(a).toBe(cores.fundo)
    expect(a).not.toBe(cores.destaque)
  })
  it('o destaque que já é vivo continua sendo a primeira', () => {
    const c: CoresKit = { fundo: '#101014', tinta: '#ffffff', destaque: '#ff3b30', destaque2: '#ffd60a', extra: '#34c759' }
    expect(coresVivas(c)).toEqual(['#ff3b30', '#ffd60a'])
  })
  it('num par com preto, o preto dá lugar a um tom da outra cor', () => {
    const [a, b] = parVivo(['#d8ff3e', '#0a0809'])
    expect(a).toBe('#d8ff3e')
    expect(contraste(b, '#0b0a12')).toBeGreaterThan(10)
    expect(parVivo(['#0a0809', '#d8ff3e'])).toEqual([a, b])
    expect(parVivo(['#1f6bff', '#ffd60a'])).toEqual(['#1f6bff', '#ffd60a'])
  })
  it('sem cor nenhuma (preto e branco), as duas aparecem no escuro e são diferentes', () => {
    for (const par of [['#000000', '#ffffff'], ['#ffffff', '#000000']] as [string, string][]) {
      const [a, b] = parVivo(par)
      expect(a).toBe('#ffffff')
      expect(contraste(b, '#0b0a12')).toBeGreaterThanOrEqual(3)
      expect(distancia(a, b)).toBeGreaterThan(60)
    }
  })
})

describe('o par de cores da pessoa no template', () => {
  const PAR: [string, string] = ['#2f6bff', '#ff8a1f']
  const cores = (id: string) => KITS.find((k) => k.id === id)!.cores
  it('entra no lugar dos destaques, e a placa preta, branca ou de papel continua a do template', () => {
    expect(coresNoPar(cores('neon'), PAR)).toEqual({ ...cores('neon'), destaque: PAR[0], destaque2: PAR[1] })
  })
  it('quando a cor do template está na placa, a primeira vai para ela, e a segunda é o destaque', () => {
    // (Cinético: placa verde-limão, letras e destaque quase pretos)
    const c = coresNoPar(cores('cinetico'), PAR)
    expect([c.fundo, c.destaque]).toEqual(PAR)
    // o preto não se leria no azul: a letra vira branca; num azul claro, ela continua a do template
    expect(c.tinta).toBe('#ffffff')
    expect(coresNoPar(cores('cinetico'), ['#9cc4ff', PAR[1]]).tinta).toBe(cores('cinetico').tinta)
  })
  it('a placa escura continua escura, no tom da primeira cor', () => {
    const antes = cores('retrospecto')
    expect(brilho(antes.fundo)).toBeLessThan(0.1)
    for (const par of [PAR, ['#ffd60a', '#2f6bff'], ['#ffffff', '#e11d2e']] as [string, string][]) {
      const { fundo, tinta } = coresNoPar(antes, par)
      expect(brilho(fundo), fundo).toBeLessThanOrEqual(0.1)
      expect(contraste(tinta, fundo), fundo).toBeGreaterThanOrEqual(7)
    }
    // (o amarelo escurecido ainda tem mais vermelho e verde que azul)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(coresNoPar(antes, ['#ffd60a', '#2f6bff']).fundo.slice(i, i + 2), 16))
    expect(Math.min(r, g)).toBeGreaterThan(b * 2)
  })
  it('em todo template a primeira cor aparece, e com qualquer par o texto se lê', () => {
    let s = 11
    const ao = () => (s = (s * 16807) % 2147483647) / 2147483647
    const cor = () => '#' + Array.from({ length: 3 }, () => Math.floor(ao() * 256).toString(16).padStart(2, '0')).join('')
    const pares = [PAR, ['#ffffff', '#000000'], ['#000000', '#ffffff'], ['#7f7f7f', '#7f7f7f'], ...Array.from({ length: 60 }, () => [cor(), cor()])] as [string, string][]
    for (const k of KITS)
      for (const par of pares) {
        const onde = k.id + ' ' + par
        const c = coresNoPar(k.cores, par)
        const naPlaca = c.fundo !== k.cores.fundo
        expect(naPlaca ? c.destaque : c.destaque2, onde).toBe(par[1])
        if (!naPlaca) expect(c.destaque, onde).toBe(par[0])
        const m = coresMo(c)
        expect(contraste(c.tinta, c.fundo), onde).toBeGreaterThanOrEqual(3.6)
        for (const x of [m.realce, m.realce2, m.suave]) expect(contraste(x, c.fundo), onde + ' ' + x).toBeGreaterThanOrEqual(3)
        expect(contraste(m.sobre, c.destaque), onde).toBeGreaterThanOrEqual(3)
      }
  })
})

describe('o template que a IA monta', () => {
  it('uma ficha inteira passa como veio', () => {
    expect(kit()).toMatchObject({ id: 'ia:1', n: 'Feira Verde', desc: 'Verde escuro e creme', placa: 'solida', entrada: 'mola', letra: 'camadas', raio: 30, soltos: true, cores: { fundo: '#12372a', destaque: '#ffb52e' }, fontes: { titulo: 'fredoka' } })
  })
  it('sem a placa ou sem as cores principais, não é um template', () => {
    for (const j of [null, undefined, 'oi', 3, {}, [], daIA({ placa: 'madeira' }), daIA({ placa: undefined }), daIA({ cores: undefined }), daIA({ cores: { fundo: 'azul', tinta: '#fff', destaque: '#123456' } })]) expect(kitDaIA(j, 'x', FONTES)).toBeNull()
  })
  it('o que vier fora das listas dá lugar ao do template da mesma placa', () => {
    const base = KITS.find((k) => k.placa === 'papel')!
    const k = kit({ placa: 'papel', entrada: 'voando', letra: 7, som: null, fontes: { titulo: 'comic', texto: 'inter' }, pesos: 'fortes' })
    expect(k).toMatchObject({ entrada: base.entrada, letra: base.letra, som: base.som, pesos: base.pesos, fontes: { titulo: base.fontes.titulo, texto: 'inter', detalhe: base.fontes.detalhe } })
  })
  it('os números ficam dentro do que o desenho aguenta', () => {
    expect(kit({ esp: 9, raio: 900, traco: 80, opaco: 0, quadros: 7, pesos: { titulo: 5000, texto: 1, detalhe: 460 } })).toMatchObject({ esp: 0.2, raio: 60, traco: 10, opaco: 0.5, quadros: 0, pesos: { titulo: 900, texto: 100, detalhe: 500 } })
    expect(kit({ esp: NaN, raio: '20' })).toMatchObject({ esp: KITS.find((k) => k.placa === 'solida')!.esp, raio: KITS.find((k) => k.placa === 'solida')!.raio })
  })
  it('as cores de enfeite que faltam repetem as outras; o texto apagado é puxado até se ler', () => {
    expect(kit({ cores: { fundo: '#101010', tinta: '#ffffff', destaque: '#FF8800' } }).cores).toEqual({ fundo: '#101010', tinta: '#ffffff', destaque: '#ff8800', destaque2: '#ff8800', extra: '#ff8800' })
    expect(contraste(kit({ cores: { fundo: '#202020', tinta: '#303030', destaque: '#ff8800' } }).cores.tinta, '#202020')).toBeGreaterThanOrEqual(4.5)
  })
  it('sem placa, nada de tiras nem de blocos soltos; a fonte de números confusos vira a parecida', () => {
    expect(kit({ placa: 'nada', tiras: true, soltos: true })).toMatchObject({ tiras: false, soltos: false })
    expect(kit({ placa: 'janela', fontes: { titulo: 'pixelify', texto: 'inter', detalhe: 'inter' } }).fontes.titulo).toBe('jersey')
  })
  it('sem nome, ganha um; nome e descrição compridos são cortados', () => {
    expect(kit({ nome: '  ', descricao: undefined })).toMatchObject({ n: 'Meu template', desc: 'Criado a partir do seu arquivo' })
    const k = kit({ nome: 'a'.repeat(90), descricao: 'b '.repeat(90) })
    expect([k.n.length, k.desc.length <= 70]).toEqual([28, true])
  })
})

describe('guardar e ajustar', () => {
  it('guardado no navegador e lido de volta, ele é o mesmo', () => {
    const k: FichaKit = { ...kit(), de: 'marca.png', capa: 'data:image/jpeg;base64,AAAA' }
    expect(kitGuardado(JSON.parse(JSON.stringify(k)), FONTES)).toEqual(k)
  })
  it('o que se estragou não volta; a capa só é uma imagem', () => {
    for (const j of [null, {}, { id: '' }, { id: 'ia:1' }, { ...kit(), id: 3 }]) expect(kitGuardado(j, FONTES)).toBeNull()
    expect(kitGuardado({ ...kit(), capa: 'https://exemplo.com/x.png' }, FONTES)).not.toHaveProperty('capa')
  })
  it('a cor do texto, a transparência e o desenho que a pessoa escolheu voltam como estavam', () => {
    // (uma letra clara numa placa clara: a IA não a deixaria passar, mas quem escolheu foi a pessoa)
    const k = kitGuardado({ ...kit(), opaco: 0.2, cores: { ...kit().cores, fundo: '#ffffff', tinta: '#EEEEEE' } }, FONTES)!
    expect(k).toMatchObject({ opaco: 0.2, cores: { fundo: '#ffffff', tinta: '#eeeeee' } })
    const livre: DesenhoLivre = { pe: false, camadas: [{ id: 'a', tipo: 'forma', qual: 'ret', x: 1, y: 2, w: 30, h: 40, quando: 0, cor: '#ff0000', ent: 'mola' }], saida: 'some', som: 'pop', dur: 3 }
    expect(kitGuardado(JSON.parse(JSON.stringify({ ...kit(), livre })), FONTES)!.livre).toEqual(livre)
    expect(kitGuardado({ ...kit(), livre: { camadas: [] } }, FONTES)).not.toHaveProperty('livre')
  })
  it('as mudanças de um motion viram um template: as letras, as cores e o fundo', () => {
    const k = KITS[0]
    expect(kitComTexto(k, undefined)).toBe(k)
    expect(kitComTexto(k, {})).toBe(k)
    const n = kitComTexto(k, { fonte: 'anton', peso: 200, cor: '#010203', ac: '#0f0f0f', bg: '#fafafa', caixa: !k.caixa, esp: 4 })
    expect(n).toMatchObject({ fontes: { titulo: 'anton', texto: 'anton', detalhe: 'anton' }, cores: { ...k.cores, fundo: '#fafafa', tinta: '#010203', destaque: '#0f0f0f' }, caixa: !k.caixa, placa: k.placa })
    expect(n.pesos.titulo).toBe(Math.min(900, k.pesos.titulo + 200))
    expect(n.esp).toBeGreaterThan(0)
    expect(n.esp).toBeLessThanOrEqual(0.2)
    // sem fundo, as letras vão direto sobre o vídeo
    expect(kitComTexto(k, { bg: 'none' })).toMatchObject({ placa: 'nada', tiras: false, soltos: false, cores: k.cores })
    // e o par de cores da marca entra como entraria no motion
    const marca: [string, string] = ['#ff0055', '#00ccff']
    expect(kitComTexto(k, { marca }).cores).toEqual(coresNoPar(k.cores, marca))
  })
  it('o ajuste da pessoa muda só o que ela mexeu', () => {
    const k = KITS[0]
    expect(ajustarKit(k, undefined)).toBe(k)
    expect(ajustarKit(k, {})).toBe(k)
    const a = ajustarKit(k, { cores: { destaque: '#00ff00' } })
    expect(a.cores).toEqual({ ...k.cores, destaque: '#00ff00' })
    expect(a.fontes).toEqual(k.fontes)
  })
})

describe('a terciária', () => {
  it('a escolhida vale como está; sem ela, sai das outras duas e não se confunde com nenhuma', () => {
    expect(terceiraCor(['#7a5cff', '#19b4ff', '#ff7ac6'])).toBe('#ff7ac6')
    for (const [a, b] of [['#7a5cff', '#19b4ff'], ['#ff0000', '#00ff88'], ['#2f6bff', '#ff8a1f'], ['#ffffff', '#ffe600'], ['#e5281c', '#15120e'], ['#101014', '#ffffff']]) {
      const c = terceiraCor([a, b])
      expect(c).toMatch(/^#[0-9a-f]{6}$/)
      expect([a, b]).not.toContain(c)
    }
  })
  it('todo template dá três cores diferentes', () => {
    for (const k of KITS) {
      const t = tresVivas(k.cores)
      expect(new Set(t).size, k.id).toBe(3)
      expect(t.slice(0, 2)).toEqual(coresVivas(k.cores))
    }
  })
  it('no template, ela vai para os detalhes; na placa colorida, para o segundo destaque, e aparece nela', () => {
    const de = (id: string) => KITS.find((k) => k.id === id)!.cores
    expect(coresNoPar(de('neon'), ['#e11d74', '#14b8a6', '#ffd23f'])).toMatchObject({ destaque: '#e11d74', destaque2: '#14b8a6', extra: '#ffd23f' })
    const c = coresNoPar(de('cinetico'), ['#2f6bff', '#ff8a1f', '#ffd84d'])
    expect(c.destaque2).toBe('#ffd84d')
    expect(contraste(c.destaque2, c.fundo)).toBeGreaterThanOrEqual(2.2)
  })
  it('num motion, cada uma das três se troca sozinha', () => {
    const k = KITS[0]
    expect(kitComTexto(k, { ac: '#111111', ac2: '#222222', ac3: '#333333' }).cores).toMatchObject({ destaque: '#111111', destaque2: '#222222', extra: '#333333' })
    expect(kitComTexto(k, { ac3: '#333333' }).cores).toEqual({ ...k.cores, extra: '#333333' })
  })
})
