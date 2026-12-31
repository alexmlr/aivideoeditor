// Aberturas em que a letra faz tudo: a elástica, o eco, o cartaz, a caneta marca-texto e o painel de aeroporto.
import { legivel } from '../core/kits'
import { letrasDe } from '../core/escritas'
import { linhaAte, pincelada, risco, texturizar, volta } from './motionBase'
import { acaso, alfa, caixa, chega, cheio, cl, cobre, deFoto, entre, escreve, freia, fundoPara, mistura, mola, NOITE, noLugar, poeLogo, pr, seLe, sobre, terceira, texto, usar, vai, type Letra, type Modelo, type Texto } from './vinhetaBase'
import { bloco, emLinhas, esticado, logoNo, porLinha, reta } from './vinhetaPecas'

const ANTON: Letra = { id: 'anton', peso: 400, esp: 0, caixa: true }
const TIGHT_MEIO: Letra = { id: 'intertight', peso: 600, esp: -0.005 }
const SYNE: Letra = { id: 'syne', peso: 800, esp: -0.03, caixa: true }
const SYNE_LEVE: Letra = { id: 'syne', peso: 600, esp: 0 }
const TIGHT_FORTE: Letra = { id: 'intertight', peso: 800, esp: -0.035 }
const NEWS: Letra = { id: 'newsreader', peso: 600, esp: -0.03 }
const CAVEAT: Letra = { id: 'caveat', peso: 700, esp: 0 }
const ROBOTO: Letra = { id: 'robotocond', peso: 700, esp: 0, caixa: true }
const ROBOTO_LEVE: Letra = { id: 'robotocond', peso: 500, esp: 0.03 }

const GIRA = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']

/** Elástica: de quanto em quanto uma linha cresce e quando todas se acertam (o som também usa). */
export const tempoElastica = (D: number) => ({ passo: 0.36 * Math.min(1, D / 4), fim: 1.75 * Math.min(1, D / 4) })

export const LETRAS: Modelo[] = [
  {
    id: 'elastica',
    n: 'Elástica',
    lado: 'abre',
    fam: 'letras',
    alta: true,
    dica: 'As linhas enchem a tela e esticam a cada batida',
    fontes: [ANTON, TIGHT_MEIO],
    cores: ['#ff4a1c', '#17101c', '#ffc93a'],
    fundo: (m) => m.c1,
    tinta: (m) => seLe(m.c2, m.cf),
    desenha(q) {
      const { c, L, A, t, D, e, v, m, tx, logo } = q
      if (q.foto) deFoto(q, 0.6)
      else cheio(q, q.fu)
      const ls = emLinhas(m.titulo.toLocaleUpperCase(m.idioma ?? 'pt-BR'), v ? 6 : 4, v ? 3 : 5)
      if (!ls.length) return
      // uma palavra só se repete
      const linhas = ls.length === 1 ? [ls[0], ls[0], ls[0]] : ls
      const S = m.sub.trim() ? texto(c, m.sub, TIGHT_MEIO, L * 0.86, 1, v ? 42 : 44, 1.3) : null
      const mg = v ? 44 : 48
      const topo = logo ? mg + (v ? 150 : 120) : mg
      const alto = A - topo - mg - (S ? S.alt + 34 : 0)
      const n = linhas.length
      // a cada batida, uma linha cresce e as outras se apertam; no fim, todas quase iguais
      const { passo, fim } = tempoElastica(D)
      const bat = Math.floor(t / passo)
      const qual = (b: number) => [0, 2, 1, 3, 2, 0][b % 6] % n
      const peso = (b: number, i: number) => (b * passo >= fim ? 1 : i === qual(b) ? 3.4 : 0.8)
      const k = mola(cl((t - bat * passo) / (passo * 0.8)))
      const ws = linhas.map((_, i) => {
        const a = bat ? peso(bat - 1, i) : 1
        const w = a + (peso(bat, i) - a) * k
        return Math.max(0.3, w + (t > fim ? 0.13 * Math.sin((t - fim) * 2.4 + i * 1.7) * cl((t - fim) * 2) : 0))
      })
      const soma = ws.reduce((a, b) => a + b, 0)
      const vao = v ? 22 : 24
      let y = topo
      const vez = terceira(m)
      linhas.forEach((s, i) => {
        const h = ((alto - vao * (n - 1)) * ws[i]) / soma
        const entra = freia(pr(e, 0.03 * i, 0.4))
        const forte = t < fim ? cl(i === qual(bat) ? k : 1 - k) * (i === qual(bat) || (bat > 0 && i === qual(bat - 1)) ? 1 : 0) : 0
        c.save()
        c.translate((i % 2 ? 1 : -1) * L * (1 - entra), 0)
        if (forte > 0.02 && !q.foto) {
          // a linha da vez troca as cores
          c.fillStyle = alfa(vez, forte)
          c.fillRect(0, y - vao / 2, L, h + vao)
        }
        c.fillStyle = q.foto ? (forte > 0.5 ? m.c1 : tx) : mistura(tx, seLe(tx, vez), forte)
        esticado(c, s, ANTON, mg, y, L - mg * 2, h)
        c.restore()
        y += h + vao
      })
      if (logo) poeLogo(c, logo, L / 2, mg + (topo - mg) / 2 - 14, 420, topo - mg - 30, mola(pr(e, 0.2, 0.6)), q.atras)
      if (S) {
        c.globalAlpha = chega(pr(e, 0.6, 0.5))
        escreve(c, S, S.dir ? L - mg : mg, A - mg - S.alt + 6, tx, { al: S.dir ? 'dir' : 'esq' })
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'eco',
    n: 'Eco',
    lado: 'abre',
    fam: 'letras',
    dica: 'O título se multiplica em linhas coloridas que se abrem e voltam',
    fontes: [SYNE, SYNE_LEVE],
    cores: ['#ff4f8b', '#ffd24f'],
    fundo: '#0f0c1a',
    desenha(q) {
      const { c, A, t, e, v, m, cx, tx, fu } = q
      if (q.foto) deFoto(q, 0.72)
      else cheio(q, fu)
      const B = bloco(q, SYNE, SYNE_LEVE, { px: [178, 150], larg: [0.86, 0.9], linhas: [2, 5], linha: 0.98, menor: [44, 44], vao: 86, logo: 120 })
      const yc = B.y1 + B.T.alt / 2
      // abre até as bordas, volta e fica respirando
      const abre = freia(pr(e, 0.28, 0.7))
      const volta = vai(pr(e, 1.05, 0.7))
      const N = 7
      const passo = (B.T.alt + 14) * abre * (1 - volta) + (v ? 17 : 15) * volta + 3 * Math.sin(t * 1.7) * cl(e - 1.8)
      const entra = mola(pr(e, 0, 0.45))
      c.save()
      c.translate(cx, yc)
      c.scale(0.7 + 0.3 * entra, 0.7 + 0.3 * entra)
      c.translate(-cx, -yc)
      c.globalAlpha = cl(entra * 1.5)
      c.lineJoin = 'round'
      if (passo > 0.5)
        for (let i = N; i > 0; i--) {
          const k = i / N
          if (i * passo > A * 0.5 + B.T.alt) continue
          const cor = entre(m, k)
          for (const lado of [-1, 1]) {
            c.save()
            c.globalAlpha *= 1 - k * (0.35 + 0.4 * volta)
            const dx = 16 * Math.sin(t * 2.1 - i * 0.42) * abre
            escreve(c, B.T, cx + dx, B.y1 + lado * i * passo, cor, { traco: 3.5 })
            c.restore()
          }
        }
      // (o miolo cobre as linhas de trás)
      if (!q.foto) escreve(c, B.T, cx, B.y1, fu, { traco: 22 })
      escreve(c, B.T, cx, B.y1, tx)
      c.restore()
      logoNo(q, B, mola(pr(e, 1.3, 0.6)))
      if (B.S) {
        const k = chega(pr(e, 1.5, 0.5))
        c.globalAlpha = k
        const w = B.S.w + 76
        c.fillStyle = m.c1
        caixa(c, cx - w / 2, B.y2 - 16 + 18 * (1 - k), w, B.S.alt + 32, 99)
        c.fill()
        escreve(c, B.S, cx, B.y2 + 18 * (1 - k), sobre(m.c1))
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'cartaz',
    n: 'Cartaz',
    lado: 'abre',
    fam: 'letras',
    dica: 'O cartaz suíço: arcos que giram, fios e letra grande à esquerda',
    fontes: [TIGHT_FORTE, TIGHT_MEIO],
    cores: ['#e5281c', '#15120e', '#f2b134'],
    fundo: '#f3efe4',
    tinta: (m) => seLe(m.c2, m.cf, 4.5),
    emoldura: true,
    solta: true,
    desenha(q) {
      const { c, L, A, t, e, v, m, tx, fu, foto, logo } = q
      cheio(q, fu)
      const mg = v ? 76 : 96
      const T = texto(c, m.titulo, TIGHT_FORTE, L * (v ? 0.86 : 0.54), v ? 5 : 4, v ? 196 : 200, 0.95, A * (v ? 0.4 : 0.62))
      const lado = T.dir ? -1 : 1
      const xis = (x: number) => (T.dir ? L - x : x)
      // os arcos, cada um com a sua espessura, giram até o lugar deles
      const [px, py] = v ? [xis(L * 0.66), A * 0.81] : [xis(L * 0.89), A * 0.62]
      const z = v ? 0.96 : 1.06
      const arcos: [r: number, w: number, de: number, quanto: number, ini: number, cor: string][] = [
        [90, 60, 0.2, 1.45, 0.1, m.c1], [180, 40, 0.75, 1.2, 0.18, tx], [272, 78, 1.1, 1.05, 0.24, m.c1], [392, 92, 0.42, 0.9, 0.32, terceira(m)], [520, 58, 1.24, 0.72, 0.4, tx],
        [648, 118, 0.86, 0.66, 0.46, m.c1],
      ]
      c.save()
      c.translate(px, py)
      c.scale(lado * z, z)
      if (foto) {
        // a foto entra no miolo dos arcos
        const p = freia(pr(e, 0.1, 0.9))
        c.save()
        c.beginPath()
        c.arc(0, 0, 330 * p, 0, Math.PI * 2)
        c.clip()
        c.scale(lado, 1)
        cobre(c, foto, -335, -335, 670, 670, 1.05)
        c.restore()
      }
      arcos.forEach(([r, w, de, quanto, ini, cor], i) => {
        if (foto && r < 340) return
        const p = freia(pr(e, ini, 1.15))
        if (p <= 0) return
        const a = Math.PI * de + (i % 2 ? -1 : 1) * (1 - p) * Math.PI * 1.2 + 0.05 * Math.sin(t * 0.6 + i * 1.3)
        c.strokeStyle = cor
        c.lineWidth = w
        c.beginPath()
        c.arc(0, 0, r, a, a + Math.PI * quanto * p)
        c.stroke()
      })
      c.restore()
      // os fios da grade
      const fio = vai(pr(e, 0.05, 0.9))
      c.fillStyle = tx
      const yT = v ? 210 : A - mg - T.alt
      const S = m.sub.trim() ? texto(c, m.sub, TIGHT_MEIO, L * (v ? 0.7 : 0.4), 3, v ? 46 : 42, 1.18) : null
      const x0 = xis(mg)
      const al = T.dir ? 'dir' : 'esq'
      const larg = (v ? L - mg * 2 : L * 0.46) * fio
      c.fillRect(T.dir ? x0 - larg : x0, mg, larg, 7)
      if (S) {
        c.globalAlpha = chega(pr(e, 0.75, 0.6))
        escreve(c, S, x0, mg + 24, tx, { al })
        c.globalAlpha = 1
      }
      if (logo) {
        // uma etiqueta da cor do papel (ou a que mostra o logo) corta os arcos em volta dele
        const k = Math.min(300 / (logo.naturalWidth || 1), 96 / (logo.naturalHeight || 1))
        const [w, h] = [logo.naturalWidth * k, logo.naturalHeight * k]
        const x = xis(L - mg) - (T.dir ? 0 : w)
        c.globalAlpha = chega(pr(e, 0.9, 0.5))
        noLugar(c, x + w / 2, mg + h / 2, () => {
          c.fillStyle = fundoPara(logo, fu, '#17151f', '#ffffff')
          c.fillRect(x - 30, mg - 26, w + 60, h + 52)
          c.drawImage(logo, x, mg, w, h)
        })
        c.globalAlpha = 1
      }
      const y1 = v ? Math.max(yT, mg + 60 + (S?.alt ?? 0) + 60) : yT
      // um respiro da cor do papel separa a letra dos arcos
      c.lineJoin = 'round'
      const sobe = (i: number) => freia(pr(e, 0.45 + i * 0.075, 0.9))
      escreve(c, T, x0, y1, fu, { al, sobe, traco: 26 })
      escreve(c, T, x0, y1, tx, { al, sobe })
    },
  },
  {
    id: 'grifo',
    n: 'Marca-texto',
    lado: 'abre',
    fam: 'letras',
    alta: true,
    dica: 'A caneta grifa cada linha, circula a última palavra e anota ao lado',
    fontes: [NEWS, CAVEAT],
    cores: ['#ffe045', '#ff5a36'],
    fundo: '#fcf9f0',
    tinta: '#1b1922',
    desenha(q) {
      const { c, L, A, e, v, m, cx, tx, fu, claro, foto } = q
      if (foto) deFoto(q)
      else {
        cheio(q, fu)
        texturizar(c, 'papel', 0, 0, L, A, claro ? 1 : 0.5)
        // a pauta do caderno
        c.fillStyle = alfa(tx, 0.06)
        for (let y = 90; y < A; y += 74) c.fillRect(0, y, L, 2)
        c.fillStyle = alfa(terceira(m), 0.45)
        c.fillRect(L * (v ? 0.075 : 0.065), 0, 3, A)
      }
      const B = bloco(q, NEWS, CAVEAT, { px: [200, 184], larg: [0.78, 0.82], linhas: [3, 5], linha: 1.18, menor: [76, 74], vao: v ? 74 : 60 })
      logoNo(q, B, chega(pr(e, 0, 0.5)))
      const n = B.T.linhas.length
      const cada = Math.min(0.3, 0.8 / Math.max(1, n))
      // o grifo passa por baixo da letra
      porLinha(B.T, B.y1, (l, i, y) => {
        const p = vai(pr(e, 0.55 + i * cada, cada + 0.16))
        if (p <= 0) return
        const [w, h] = [l.w + l.px * 0.26, l.px * 0.74]
        const x = cx - w / 2
        c.save()
        c.beginPath()
        c.rect(l.dir ? x + w + 40 - (w + 80) * p : x - 40, y - l.px * 0.3, (w + 80) * p, l.lh + l.px * 0.6)
        c.clip()
        c.translate(x, y + l.lh * 0.5 - h * 0.44)
        if (claro && !foto) c.globalCompositeOperation = 'multiply'
        c.fillStyle = m.c1
        c.fill(pincelada(w, h, 3 + i * 2.7))
        c.globalAlpha = 0.35
        c.translate(h * 0.1, h * 0.36)
        c.fill(pincelada(w * 0.98, h * 0.5, 9 + i * 1.7))
        c.restore()
      })
      // (onde a letra não se lê sobre o grifo, ela muda de cor quando ele passa)
      const noGrifo = seLe(tx, m.c1, 3)
      const palavras = B.T.linhas.flatMap((l, i) => l.ps.map(() => i))
      escreve(c, B.T, cx, B.y1, tx, { op: (i) => chega(pr(e, 0.05 + i * 0.05, 0.4)) })
      if (noGrifo !== tx)
        porLinha(B.T, B.y1, (l, i, y) => {
          const p = vai(pr(e, 0.55 + i * cada, cada + 0.16))
          if (p <= 0) return
          const w = l.w + l.px * 0.26
          c.save()
          c.beginPath()
          c.rect(l.dir ? cx + w / 2 - w * p : cx - w / 2, y - l.px * 0.2, w * p, l.lh + l.px * 0.4)
          c.clip()
          escreve(c, l, cx, y, noGrifo)
          c.restore()
        })
      // a volta da caneta na última palavra
      const ult = B.T.linhas[n - 1]
      const u = ult?.ps[ult.ps.length - 1]
      if (u && palavras.length > 1) {
        const x = cx - ult.w / 2 + u.x + u.w / 2
        const y = B.y1 + (n - 0.5) * B.T.lh
        c.strokeStyle = foto ? terceira(m) : legivel(terceira(m), fu, 1.8)
        c.lineWidth = 9
        c.lineCap = c.lineJoin = 'round'
        const k = vai(pr(e, 1.25, 0.55))
        if (k > 0) {
          linhaAte(c, volta(x, y, u.w / 2 + B.T.px * 0.3, B.T.px * 0.6, 4.2, 1.1), k)
          c.stroke()
        }
      }
      if (B.S) {
        // a anotação à mão, com a seta
        const k = pr(e, 1.55, 0.6)
        if (k <= 0) return
        c.save()
        c.translate(cx, B.y2 + B.S.alt / 2)
        c.rotate(-0.025)
        const lar = B.S.w * vai(k) + 20
        c.beginPath()
        c.rect(B.S.dir ? B.S.w / 2 + 10 - lar : -B.S.w / 2 - 10, -B.S.alt, lar, B.S.alt * 2)
        c.clip()
        escreve(c, B.S, 0, -B.S.alt / 2, foto ? tx : seLe(m.c2, fu))
        c.restore()
        c.strokeStyle = foto ? tx : seLe(m.c2, fu)
        c.lineWidth = 6
        const x = cx - B.S.w / 2 - 34
        const y = B.y2 + B.S.alt / 2 + 10
        if (e > 1.95) {
          linhaAte(c, risco(x, y, x - 62, y - 66, 2, 3), pr(e, 1.95, 0.25))
          c.stroke()
        }
        if (e > 2.15) {
          reta(c, [[x - 66, y - 34], [x - 63, y - 68], [x - 30, y - 62]])
          c.stroke()
        }
      }
    },
  },
  {
    id: 'painel',
    n: 'Painel',
    lado: 'abre',
    fam: 'letras',
    dica: 'As letras giram como num painel de aeroporto até formar o título',
    fontes: [ROBOTO, ROBOTO_LEVE],
    cores: ['#ffd23c', '#ff5a3c'],
    fundo: '#0d0e12',
    tinta: (m) => seLe(m.c1, m.cf),
    emoldura: true,
    desenha(q) {
      const { c, L, A, t, D, e, v, m, tx, fu, logo, foto, claro } = q
      cheio(q, mistura(fu, claro ? '#ffffff' : NOITE, 0.4))
      // cada letra ocupa uma casa; onde as letras se ligam, a palavra inteira ocupa as que precisar
      const tit = m.titulo.toLocaleUpperCase(m.idioma ?? 'pt-BR')
      const pals = tit.trim().split(/[\s\u200b]+/).filter(Boolean).map((p) => letrasDe(p))
      const casas = (p: string[]) => p.reduce((n, s) => n + Math.max(1, Math.ceil([...s].length * 0.62)), 0)
      const quebra = (max: number) => {
        const out: string[][][] = []
        let u = -1
        for (const p of pals) {
          const n = casas(p)
          if (u >= 0 && u + 1 + n <= max) {
            out[out.length - 1].push(p)
            u += 1 + n
          } else {
            out.push([p])
            u = n
          }
        }
        return out
      }
      // a maior casa em que o título inteiro cabe
      let cols = Math.max(6, ...pals.map(casas))
      let best = { cw: 0, vale: 0, linhas: [] as string[][][], cols }
      for (let k = cols; k <= 26; k++) {
        const ls = quebra(k)
        const cw = Math.min((L * 0.94) / (k + 1), (A * (v ? 0.5 : 0.62)) / Math.max(1, ls.length) / 1.5, v ? 150 : 170)
        // (uma palavrinha sozinha na última linha só vale a pena se a letra crescer muito)
        const n = ls.map((l) => l.reduce((a, p) => a + casas(p), l.length - 1))
        const vale = cw * (n.length > 1 && n[n.length - 1] < 0.4 * Math.max(...n) ? 0.7 : 1)
        if (vale > best.vale + 0.01) best = { cw, vale, linhas: ls, cols: k }
      }
      cols = Math.ceil(L / best.cw) + 1
      if ((cols - best.cols) % 2) cols++
      const cw = L / (cols - 1)
      const ch = cw * 1.48
      const lins = Math.ceil(A / ch) + 1
      const x0 = (L - cols * cw) / 2
      const y0 = (A - lins * ch) / 2
      const linha0 = Math.floor((lins - best.linhas.length) / 2)
      const no = new Map<string, { s: string; w: number }>()
      best.linhas.forEach((l, i) => {
        const n = l.reduce((a, p) => a + casas(p), l.length - 1)
        let x = Math.round((cols - n) / 2)
        const dir = /[\u0590-\u08ff]/.test(l.flat().join(''))
        for (const p of dir ? [...l].reverse() : l) {
          for (const s of p) {
            const w = Math.max(1, Math.ceil([...s].length * 0.62))
            no.set(i + linha0 + ',' + x, { s, w })
            for (let k = 1; k < w; k++) no.set(i + linha0 + ',' + (x + k), { s: '', w: 0 })
            x += w
          }
          x++
        }
      })
      const f: Letra = ROBOTO
      const passo = 0.062
      const casa = mistura(fu, sobre(fu), 0.085)
      const escura = mistura(fu, sobre(fu), 0.05)
      const letra = (s: string, x: number, y: number, w: number, h: number) => {
        if (!s) return
        const px = h * 0.74
        const T: Texto = texto(c, s, f, w * 0.96, 1, px, 1)
        usar(c, T.f, T.px)
        c.fillText(T.linhas[0]?.ps[0]?.s ?? s, x + w / 2 - T.w / 2, y + h / 2 + T.cap / 2 - T.ergue)
      }
      for (let b = 0; b < lins; b++)
        for (let a = 0; a < cols; a++) {
          const chave = b + ',' + a
          const d = no.get(chave)
          if (d && !d.w) continue
          const w = cw * (d?.w ?? 1)
          const [x, y] = [x0 + a * cw + 3, y0 + b * ch + 3]
          const [W, H] = [w - 6, ch - 6]
          const n = a * 3.1 + b * 17.7
          // quanto falta para ela parar: as da esquerda param antes
          const para = d ? 0.62 + a * 0.028 + (b - linha0) * 0.1 + 0.4 * acaso(n) : 0.25 + 0.75 * acaso(n)
          const giros = Math.ceil(para / passo)
          const g = e / passo
          const i = Math.floor(g)
          const fr = g - i
          const vira = i < giros
          const qualLetra = (k: number) => (k >= giros ? (d?.s ?? '') : d ? GIRA[Math.floor(acaso(n + k * 1.7) * 36)] : acaso(n + k) > 0.6 ? GIRA[Math.floor(acaso(n + k * 2.3) * 36)] : '')
          const metade = (s: string, cima: boolean, esc: number) => {
            c.save()
            c.beginPath()
            c.rect(x, cima ? y : y + H / 2, W, H / 2)
            c.clip()
            c.translate(0, y + H / 2)
            c.scale(1, Math.max(0.001, esc))
            c.translate(0, -y - H / 2)
            c.fillStyle = cima ? casa : escura
            caixa(c, x, y, W, H, 9)
            c.fill()
            c.fillStyle = d ? tx : alfa(terceira(m), 0.75)
            letra(s, x, y, W, H)
            c.restore()
          }
          if (!vira) {
            metade(d?.s ?? '', true, 1)
            metade(d?.s ?? '', false, 1)
          } else {
            const [velha, nova] = [qualLetra(i), qualLetra(i + 1)]
            metade(nova, true, 1)
            metade(velha, false, 1)
            if (fr < 0.5) metade(velha, true, 1 - fr * 2)
            else metade(nova, false, fr * 2 - 1)
          }
          c.fillStyle = alfa(mistura(fu, NOITE, 0.7), claro ? 0.25 : 0.9)
          c.fillRect(x, y + H / 2 - 1.5, W, 3)
        }
      // a foto (ou o logo) e o texto menor, numa faixa embaixo
      const S = m.sub.trim() ? texto(c, m.sub, ROBOTO_LEVE, L * (v ? 0.78 : 0.7), 1, v ? 46 : 46, 1.3) : null
      const k = freia(pr(e, 0.9, 0.7))
      const h = v ? 150 : 118
      if (S || logo || foto) {
        c.save()
        c.translate(0, (h + 10) * (1 - k))
        c.fillStyle = m.c2
        c.fillRect(0, A - h, L, h)
        c.fillStyle = terceira(m)
        c.fillRect(0, A - h, L, 10)
        const cor = sobre(m.c2)
        const mg = v ? 60 : 70
        const pisca = Math.floor(t * 2.4) % 2 === 0
        const lado = S?.dir ? -1 : 1
        const x = S?.dir ? L - mg : mg
        c.fillStyle = alfa(cor, pisca ? 1 : 0.25)
        c.beginPath()
        c.arc(x + lado * 12, A - h / 2, 13, 0, Math.PI * 2)
        c.fill()
        if (S) escreve(c, S, x + lado * 50, A - h / 2 - S.alt / 2, cor, { al: S.dir ? 'dir' : 'esq' })
        if (logo) poeLogo(c, logo, S?.dir ? mg + 140 : L - mg - 140, A - h / 2, 280, h - 40, 1, m.c2)
        c.restore()
      }
      if (foto) {
        c.save()
        c.globalAlpha = 0.16
        cobre(c, foto, 0, 0, L, A - h * k, 1 + 0.06 * (t / D))
        c.restore()
      }
    },
  },
]
