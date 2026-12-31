// Os modelos de abertura e de encerramento (aba Abertura): Canvas 2D, como função do tempo. A mesma função desenha a miniatura do
// painel, a prévia e os quadros da exportação. As contas são num quadro de 1920×1080 (em pé, 1080×1920); o destino só muda a escala.
import { COLA, daDireita, ENTRE_PALAVRAS, semEspaco, toques } from '../core/escritas'
import { juntos } from '../core/escrito'
import { contraste } from '../core/kits'
import { fixaNo } from '../core/palavrasFixas'
import type { ModeloVinheta, Vinheta } from '../core/vinheta'
import { anotar } from './escrito'
import { fonteMo, letrasProntas, ligarFonte } from './fontesMo'
import { acaso, alfa, bolha, bordas, caixa, chega, cheio, cl, cobre, coluna, coresDoFundo, deFoto, degrade, escreve, esquecerMedidas, FAMILIAS, fixa, fixas, freia, letraNo, luzes, mistura, mola, NOITE, noLugar, noTom, pedir, poeLogo, porLetras, pr, respira, seLe, sobre, terceira, texto, tracar, usar, usarIdioma, usarLugar, vai, type C, type ImagensModelo, type Letra, type LogoSolto, type Modelo, type Quadro } from './vinhetaBase'
import { doZero, modeloDaArte } from './vinhetaArte'
import { CINEMA } from './vinhetaCinema'
import { LETRAS } from './vinhetaLetras'
import { MODERNAS } from './vinhetaModernas'
import { PAPEL } from './vinhetaPapel'
import { RETRO } from './vinhetaRetro'
import { TECH } from './vinhetaTech'
import { TEMAS } from './vinhetaTemas'

export { coresDoFundo, FAMILIAS, type Familia, type ImagensModelo, luzDosPontos, type Modelo, veuDaFoto } from './vinhetaBase'

// ---------- os tempos que o som também usa (vinhetaSintese.ts) ----------
/** Os grupos de palavras da Tipografia: a de uma ou duas letras anda com a seguinte. */
const gruposDe = (titulo: string, junta = ' '): string[] => {
  const gs: string[] = []
  for (const p of titulo.trim().split(ENTRE_PALAVRAS).filter(Boolean)) {
    const u = gs[gs.length - 1]
    if (u && u.length <= 2) gs[gs.length - 1] = u + junta + p
    else gs.push(p)
  }
  return gs
}
/** Tipografia: os grupos de palavras, quanto cada um fica e quando entra o título. */
export function tempoTipografia(titulo: string, D: number) {
  const gs = gruposDe(titulo)
  const passo = Math.min(0.46, (D * 0.56) / Math.max(1, gs.length))
  return { gs, passo, fimA: passo * gs.length }
}
/** A tradução no ritmo do original, que é o do som: em cada batida entra uma palavra (ou duas, se ela tem mais; ou a mesma, se tem menos). */
export function noRitmo(titulo: string, n: number, idioma: string): string[] {
  const junta = semEspaco(idioma) ? COLA : ' '
  const gs = gruposDe(titulo, junta)
  while (gs.length > Math.max(1, n)) {
    let k = 0
    for (let i = 1; i < gs.length - 1; i++) if (gs[i].length + gs[i + 1].length < gs[k].length + gs[k + 1].length) k = i
    gs.splice(k, 2, gs[k] + junta + gs[k + 1])
  }
  return gs.length ? Array.from({ length: n }, (_, i) => gs[Math.floor((i * gs.length) / n)]) : gs
}
/** Digitação: quando a primeira letra entra e quanto a frase leva. */
export const tempoDigita = (letras: number, D: number) => ({ ini: 0.5 * Math.min(1, D / 4), dura: Math.min(D * 0.5, letras / 15) })
/** Contagem: quantos números e quanto cada um fica. */
export function tempoContagem(D: number) {
  const n = Math.max(2, Math.min(5, Math.round(D)))
  return { n, passo: D / n }
}
/** Inscreva-se: em que ponto da duração vem o clique. */
export const CLICA_INSCREVA = 0.46
/** O botão dela, antes e depois do clique: "Seguir", quando o texto convida a seguir o perfil. */
export const botaoDe = (texto: string): ['Seguir', 'Seguindo'] | ['Inscrever-se', 'Inscrito'] =>
  !/inscrev/i.test(texto) && /\b(siga|sigam|segue|seguir|perfil)\b/i.test(texto) ? ['Seguir', 'Seguindo'] : ['Inscrever-se', 'Inscrito']
/** As palavras do botão desta vinheta, no idioma dela. */
function noBotao(m: ModeloVinheta): string[] {
  const { titulo, sub } = m.de ?? m
  const ps = botaoDe(titulo + ' ' + sub)
  return ps.map((p) => {
    const no = m.idioma ? fixaNo(p === 'Inscrever-se' ? 'Inscreva-se' : p, m.idioma) : p
    // (sem nada escrito não há botão: volta a palavra de sempre)
    return fixa(m, p, no).trim() || no
  })
}
/** A cor dele depois do clique. */
const CLICADO = '#f3f2f8'

// ---------- os modelos ----------
const SORA: Letra = { id: 'sora', peso: 700, esp: -0.025 }
const SORA_LEVE: Letra = { id: 'sora', peso: 400, esp: 0.005 }
const ANTON: Letra = { id: 'anton', peso: 400, esp: 0.005, caixa: true }
const OUTFIT: Letra = { id: 'outfit', peso: 600, esp: -0.01 }
const OUTFIT_LEVE: Letra = { id: 'outfit', peso: 400, esp: 0.02 }
const SPACE: Letra = { id: 'space', peso: 700, esp: -0.03, caixa: true }
const MONO: Letra = { id: 'jetbrains', peso: 500, esp: 0.02 }
const JAKARTA: Letra = { id: 'jakarta', peso: 800, esp: -0.025 }
const JAKARTA_LEVE: Letra = { id: 'jakarta', peso: 500, esp: 0 }
const JAKARTA_CAMPO: Letra = { id: 'jakarta', peso: 600, esp: -0.015 }
const JAKARTA_BOTAO: Letra = { ...JAKARTA, peso: 700 }
const SORA_MEIO: Letra = { ...SORA_LEVE, peso: 600 }
const SORA_FORTE: Letra = { ...SORA, peso: 800 }

const DAQUI: Modelo[] = [
  {
    id: 'aurora',
    n: 'Gradiente',
    lado: 'abre',
    dica: 'Cores que se movem e o título subindo palavra por palavra',
    fontes: [SORA, SORA_LEVE],
    fam: 'moderna',
    alta: true,
    cores: ['#7a5cff', '#19b4ff'],
    fundo: (m) => mistura(m.c1, NOITE, 0.88),
    desenha(q) {
      const { c, L, e, v, m, logo, cx, tx } = q
      if (q.foto) deFoto(q)
      else luzes(q, q.fu)
      bordas(q)
      respira(q)
      const T = texto(c, m.titulo, SORA, L * 0.82, v ? 4 : 2, v ? 128 : 156)
      const S = m.sub ? texto(c, m.sub, SORA_LEVE, L * 0.72, 2, v ? 44 : 46, 1.35) : null
      const [y0, y1, y2] = coluna(q, [logo ? 150 : 0, T.alt, S?.alt ?? 0], v ? 44 : 38)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0, 0.6))
        poeLogo(c, logo, cx, y0 + 75, 420, 150, 0.9 + 0.1 * chega(pr(e, 0, 0.8)), q.atras)
        c.globalAlpha = 1
      }
      escreve(c, T, cx, y1, degrade(c, cx - T.w / 2, 0, cx + T.w / 2, 0, tx, noTom(q, m.c2, 0.7)), { sobe: (i) => freia(pr(e, 0.2 + i * 0.08, 1)) })
      if (S) {
        c.globalAlpha = 0.86 * chega(pr(e, 0.85, 0.7))
        escreve(c, S, cx, y2 + 26 * (1 - chega(pr(e, 0.85, 0.8))), tx)
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'cinetica',
    n: 'Tipografia',
    lado: 'abre',
    dica: 'As palavras batem na tela uma a uma, no tamanho dela',
    fontes: [ANTON, JAKARTA_LEVE],
    fam: 'letras',
    alta: true,
    cores: ['#ff4d2e', '#ffd23f'],
    fundo: (m) => m.c1,
    desenha(q) {
      const { c, L, A, t, D, v, m, cx, cy } = q
      const { gs: daqui, passo, fimA } = tempoTipografia(m.de?.titulo ?? m.titulo, D)
      const gs = m.idioma ? noRitmo(m.titulo, daqui.length, m.idioma) : daqui
      const pares: [string, string][] = [
        [q.fu, m.ct ?? coresDoFundo(this, m).ct],
        m.cf ? [m.c1, sobre(m.c1)] : [mistura(m.c1, NOITE, 0.9), m.c2],
        [m.c2, sobre(m.c2)],
        [terceira(m), sobre(terceira(m))],
      ]
      if (t < fimA) {
        const i = Math.min(gs.length - 1, Math.floor(t / passo))
        const p = (t - i * passo) / passo
        const [fundo, letra] = pares[i % 4]
        cheio(q, fundo)
        const T = texto(c, gs[i], ANTON, L * 0.9, v ? 2 : 1, v ? 520 : 760, 1)
        c.translate(cx, cy)
        const z = 1 + 0.35 * (1 - freia(p * 1.9)) + 0.04 * p
        c.scale(z, z)
        c.rotate((i % 2 ? 1 : -1) * 0.03 * (1 - freia(p * 1.6)))
        escreve(c, T, 0, -T.alt / 2, letra)
        return
      }
      const u = t - fimA
      const k = Math.min(1, (D - fimA) / 1.6)
      const [fundo, letra] = pares[0]
      if (q.foto) deFoto(q, 0.7)
      else cheio(q, fundo)
      const claro = q.foto ? q.tx : letra
      // o título repetido no fundo, só no contorno, andando para os lados
      const F = texto(c, m.titulo, ANTON, 1e6, 1, v ? 210 : 230, 1)
      if (F.w > 0) {
        c.save()
        c.globalAlpha = 0.14 * chega(pr(u, 0, 0.5))
        const largo = F.w + 110
        for (let n = 0, y = -30; y < A; n++, y += F.lh * 1.04)
          for (let x = ((n % 2 ? 1 : -1) * t * 90 - (n * 340) % largo) % largo - largo; x < L; x += largo) escreve(c, F, x, y, claro, { al: 'esq', traco: 3 })
        c.restore()
      }
      respira(q, 0.03)
      const T = texto(c, m.titulo, ANTON, L * 0.86, v ? 5 : 3, v ? 250 : 300, 1.04, A * ((m.sub ? 0.64 : 0.76) - (q.logo ? 0.16 : 0)))
      const S = m.sub ? texto(c, m.sub, JAKARTA_LEVE, L * 0.7, 1, v ? 42 : 46, 1.3) : null
      const [yl, y1, y2] = coluna(q, [q.logo ? 130 : 0, T.alt, S ? S.alt + 44 : 0], 40)
      if (q.logo) {
        c.globalAlpha = chega(pr(u, 0.3 * k, 0.5 * k))
        poeLogo(c, q.logo, cx, yl + 65, 460, 130, 1, q.foto ? q.atras : fundo)
        c.globalAlpha = 1
      }
      T.linhas.forEach((l, n) => {
        const p = freia(pr(u, 0.05 * n * k, 0.7 * k))
        c.save()
        c.translate((n % 2 ? 1 : -1) * (1 - p) * L, 0)
        escreve(c, { ...T, alt: T.lh, linhas: [l] }, cx, y1 + n * T.lh, claro)
        c.restore()
      })
      if (S) {
        const p = vai(pr(u, 0.35 * k, 0.55 * k))
        const w = S.w + 84
        c.save()
        const cor = terceira(m)
        c.fillStyle = cor
        caixa(c, S.dir ? cx + w / 2 - w * p : cx - w / 2, y2, w * p, S.alt + 44, 12)
        c.fill()
        c.clip()
        escreve(c, S, cx, y2 + 22, sobre(cor))
        c.restore()
      }
    },
  },
  {
    id: 'vidro',
    n: 'Vidro',
    lado: 'abre',
    dica: 'Um cartão de vidro sobre cores vivas ou sobre a sua foto',
    fontes: [JAKARTA, JAKARTA_LEVE],
    fam: 'moderna',
    alta: true,
    cores: ['#ff5fa2', '#6a5cff'],
    fundo: (m) => mistura(m.c1, m.c2, 0.5),
    // (o vidro clareia as cores de trás: com duas claras, o texto é escuro e sem sombra)
    tinta: (m) => sobre(mistura(mistura(m.cf, '#ffffff', 0.23), NOITE, 0.12)),
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, cy, logo, foto } = q
      const ceu = () => {
        if (foto) {
          cobre(c, foto, 0, 0, L, A, 1 + 0.08 * (t / D))
          cheio(q, alfa(NOITE, 0.18))
        } else {
          if (m.cf) cheio(q, degrade(c, 0, 0, L, A, mistura(m.cf, '#ffffff', 0.12), m.cf, mistura(m.cf, NOITE, 0.15)))
          else cheio(q, degrade(c, 0, 0, L, A, mistura(m.c1, '#ffffff', 0.12), terceira(m), mistura(m.c2, NOITE, 0.15)))
          const r = Math.min(L, A)
          for (let i = 0; i < 3; i++) {
            const x = L * [0.2, 0.84, 0.62][i] + 60 * Math.sin(t * 0.6 + i * 2)
            const y = A * [0.24, 0.3, 0.84][i] + 50 * Math.cos(t * 0.5 + i)
            const R = r * [0.26, 0.19, 0.32][i]
            c.fillStyle = degrade(c, x - R, y - R, x + R, y + R, mistura([m.c2, '#ffffff', m.c1][i], '#ffffff', 0.35), [m.c2, m.c1, m.c2][i])
            c.beginPath()
            c.arc(x, y, R, 0, Math.PI * 2)
            c.fill()
          }
        }
      }
      ceu()
      const w = v ? L * 0.84 : L * 0.62
      const T = texto(c, m.titulo, JAKARTA, w - 150, v ? 4 : 3, v ? 96 : 108)
      const S = m.sub ? texto(c, m.sub, JAKARTA_LEVE, w - 170, 2, v ? 40 : 40, 1.35) : null
      const alto = 150 + (logo ? 150 : 0) + T.alt + (S ? S.alt + 26 : 0)
      const p = freia(pr(e, 0.1, 1.1))
      const x = cx - w / 2
      const y = cy - alto / 2 + 90 * (1 - p)
      c.save()
      c.globalAlpha = cl(p * 1.4)
      c.translate(cx, cy)
      c.scale(0.92 + 0.08 * p, 0.92 + 0.08 * p)
      c.translate(-cx, -cy)
      // o que está atrás do cartão aparece borrado
      c.save()
      caixa(c, x, y, w, alto, 46)
      c.shadowColor = alfa(NOITE, 0.45)
      c.shadowBlur = 70
      c.shadowOffsetY = 34
      c.fillStyle = alfa(NOITE, 0.35)
      c.fill()
      c.shadowColor = 'transparent'
      c.clip()
      c.filter = 'blur(' + Math.round(30 * (c.getTransform().a || 1)) + 'px)'
      ceu()
      c.filter = 'none'
      c.fillStyle = degrade(c, x, y, x + w, y + alto, 'rgba(255,255,255,.34)', 'rgba(255,255,255,.12)')
      c.fillRect(x, y, w, alto)
      c.fillStyle = alfa(NOITE, 0.12)
      c.fillRect(x, y, w, alto)
      // um brilho passa pelo vidro
      const b = x - 300 + (w + 600) * vai(pr(e, 0.7, 1.4))
      c.fillStyle = degrade(c, b - 130, 0, b + 130, 60, 'rgba(255,255,255,0)', 'rgba(255,255,255,.38)', 'rgba(255,255,255,0)')
      c.fillRect(x, y, w, alto)
      c.restore()
      c.strokeStyle = degrade(c, x, y, x + w, y + alto, 'rgba(255,255,255,.9)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.55)')
      c.lineWidth = 2.5
      caixa(c, x, y, w, alto, 46)
      c.stroke()
      let y1 = y + 75
      if (logo) {
        poeLogo(c, logo, cx, y1 + 52, 380, 105, 0.7 + 0.3 * mola(pr(e, 0.35, 0.7)), q.atras)
        y1 += 150
      }
      const tinta = q.tx
      if (sobre(tinta) !== '#ffffff') {
        c.shadowColor = alfa(NOITE, 0.35)
        c.shadowBlur = 18
      }
      escreve(c, T, cx, y1, tinta, { sobe: (i) => freia(pr(e, 0.35 + i * 0.07, 0.9)) })
      if (S) {
        c.globalAlpha *= 0.94 * chega(pr(e, 0.95, 0.6))
        escreve(c, S, cx, y1 + T.alt + 26, tinta)
      }
      c.restore()
    },
  },
  {
    id: 'cortina',
    n: 'Cortina',
    lado: 'abre',
    dica: 'Faixas de cor passam pela tela e revelam o título',
    fontes: [OUTFIT, OUTFIT_LEVE],
    fam: 'moderna',
    cores: ['#0fb58a', '#c6f23c'],
    fundo: (m) => mistura(m.c1, NOITE, 0.86),
    desenha(q) {
      const { c, L, A, t, e, v, m, logo, foto } = q
      // (em árabe e hebraico o texto fica à direita, e o disco, à esquerda)
      const dir = !!m.idioma && daDireita(m.titulo)
      const lado = (x: number) => (dir ? L - x : x)
      const fundo = q.fu
      const N = v ? 5 : 7
      const w = L / N
      const cobreTudo = (i: number) => vai(pr(e, 0.05 * i, 0.55))
      const abre = (i: number) => vai(pr(e, 0.62 + 0.05 * i, 0.6))
      if (foto) deFoto(q, 0.55)
      else {
        cheio(q, fundo)
        // um disco grande que gira devagar, cortado pela borda
        const R = Math.min(L, A) * 0.62
        const x = lado(v ? L * 0.8 : L * 0.86)
        const y = v ? A * 0.2 : A * 0.52
        c.save()
        c.translate(x, y)
        c.rotate(t * 0.18)
        c.fillStyle = degrade(c, -R, -R, R, R, m.c1, mistura(m.c1, m.c2, 0.75))
        c.beginPath()
        c.arc(0, 0, R * (0.8 + 0.2 * chega(pr(e, 0.7, 0.9))), 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = alfa(m.c2, 0.5)
        c.lineWidth = 3
        c.setLineDash([16, 22])
        c.beginPath()
        c.arc(0, 0, R * 1.12, 0, Math.PI * 2)
        c.stroke()
        c.restore()
        // o texto passa por cima dele: a sombra vem do lado em que a frase começa
        cheio(q, v ? degrade(c, 0, A * 0.62, 0, A * 0.12, alfa(fundo, 0.9), alfa(fundo, 0.42), alfa(fundo, 0)) : degrade(c, lado(L * 0.4), 0, lado(L * 0.94), 0, alfa(fundo, 0.86), alfa(fundo, 0.5), alfa(fundo, 0)))
      }
      const x0 = lado(v ? L * 0.09 : L * 0.085)
      const al = dir ? 'dir' : 'esq'
      const T = texto(c, m.titulo, OUTFIT, L * (v ? 0.82 : 0.7), v ? 5 : 3, v ? 136 : 164, 1.04)
      const S = m.sub ? texto(c, m.sub, OUTFIT_LEVE, L * (v ? 0.78 : 0.6), 2, v ? 46 : 50, 1.35) : null
      const [y0, y1, y2] = coluna(q, [logo ? 130 : 0, T.alt, S?.alt ?? 0], 34)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0.95, 0.5))
        const k = Math.min(340 / (logo.naturalWidth || 1), 130 / (logo.naturalHeight || 1))
        const [w, h] = [logo.naturalWidth * k, logo.naturalHeight * k]
        const x = dir ? x0 - w : x0
        noLugar(c, x + w / 2, y0 + h / 2, () => c.drawImage(logo, x, y0, w, h))
        c.globalAlpha = 1
      }
      escreve(c, T, x0, y1, q.tx, { al, sobe: (i) => freia(pr(e, 0.95 + i * 0.07, 0.9)) })
      const r = chega(pr(e, 1.1, 0.6))
      c.fillStyle = m.c2
      caixa(c, dir ? x0 - 170 * r : x0, (S ? y2 + S.alt : y1 + T.alt) + 34, 170 * r, 12, 6)
      c.fill()
      if (S) {
        c.globalAlpha = 0.85 * chega(pr(e, 1.25, 0.6))
        escreve(c, S, x0, y2, q.tx, { al })
        c.globalAlpha = 1
      }
      for (let i = 0; i < N; i++) {
        const a = cobreTudo(i)
        const b = abre(i)
        if (a <= 0 || b >= 1) continue
        c.fillStyle = [m.c1, m.c2, terceira(m), mistura(m.c1, NOITE, 0.4)][i % 4]
        // entra por baixo, sai por cima
        c.fillRect(i * w - 1, A * (1 - a), w + 2, A * (a - b))
      }
    },
  },
  {
    id: 'neon',
    n: 'Neon',
    lado: 'abre',
    dica: 'Uma linha de luz desenha a moldura e o nome acende',
    fontes: [OUTFIT, OUTFIT_LEVE],
    fam: 'tech',
    cores: ['#ff2bd6', '#21d4fd'],
    fundo: (m) => mistura(m.c1, '#050409', 0.93),
    desenha(q) {
      const { c, L, t, e, v, m, cx, cy, logo, foto } = q
      if (foto) deFoto(q, 0.8)
      else cheio(q, q.fu)
      const T = texto(c, m.titulo, OUTFIT, L * (v ? 0.72 : 0.66), v ? 4 : 2, v ? 124 : 150)
      const S = m.sub ? texto(c, m.sub, OUTFIT_LEVE, L * 0.66, 1, v ? 40 : 42, 1.3) : null
      const hl = logo ? 150 : 0
      const dentro = hl + T.alt + (S ? S.alt + 18 : 0)
      const w = Math.max(T.w, S?.w ?? 0) + (v ? 130 : 190)
      const h = dentro + (v ? 170 : 150)
      const x = cx - w / 2
      const y = cy - h / 2
      const acende = pr(e, 0.95, 0.5)
      // pisca antes de firmar
      const luz = acende >= 1 ? 0.94 + 0.06 * Math.sin(t * 9) : acende > 0 ? (acaso(Math.floor(e * 26)) > 0.45 ? acende : acende * 0.25) : 0
      c.save()
      c.globalCompositeOperation = 'screen'
      bolha(c, cx - w * 0.3, cy, w * 0.75, m.c1, 0.34 * chega(pr(e, 0.2, 1)) * (0.7 + 0.3 * luz))
      bolha(c, cx + w * 0.3, cy, w * 0.75, terceira(m), 0.3 * chega(pr(e, 0.2, 1)) * (0.7 + 0.3 * luz))
      c.restore()
      const cor = degrade(c, x, y, x + w, y + h, m.c1, m.c2)
      const r = 56
      const volta = 2 * (w + h) - 8 * r + 2 * Math.PI * r
      const k = vai(pr(e, 0, 1.1))
      const linha = (lw: number, cc: string | CanvasGradient, blur: number, brilho: string) => {
        c.strokeStyle = cc
        c.lineWidth = lw
        c.shadowColor = brilho
        c.shadowBlur = blur
        caixa(c, x, y, w, h, r)
        c.stroke()
      }
      c.save()
      c.lineCap = 'round'
      tracar(c, volta, k)
      linha(11, cor, 60, m.c1)
      linha(5, mistura(m.c2, '#ffffff', 0.75), 18, m.c2)
      // um ponto de luz corre pela moldura
      if (k >= 1) {
        c.setLineDash([volta * 0.07, volta])
        c.lineDashOffset = -((t * 0.16) % 1) * volta
        linha(8, '#ffffff', 46, m.c2)
      }
      c.restore()
      const y0 = cy - dentro / 2
      if (logo) {
        c.globalAlpha = luz
        poeLogo(c, logo, cx, y0 + 58, 360, 116, 1, q.atras)
        c.globalAlpha = 1
      }
      c.save()
      c.globalAlpha = 0.35 * chega(pr(e, 0.5, 0.5))
      escreve(c, T, cx, y0 + hl, mistura(m.c1, q.tx, 0.3), { traco: 2.5 })
      c.globalAlpha = luz
      c.shadowColor = m.c1
      c.shadowBlur = 46
      escreve(c, T, cx, y0 + hl, q.tx)
      c.restore()
      if (S) {
        c.globalAlpha = 0.9 * chega(pr(e, 1.35, 0.5))
        escreve(c, S, cx, y0 + hl + T.alt + 18, noTom(q, terceira(m), 0.45))
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'glitch',
    n: 'Glitch',
    lado: 'abre',
    dica: 'O sinal falha, as cores se separam e o nome firma',
    fontes: [SPACE, MONO],
    fam: 'tech',
    cores: ['#ff2e63', '#08f7fe'],
    fundo: '#0a0a10',
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q, 0.74)
      else {
        cheio(q, q.fu)
        bolha(c, L * 0.5, A * 0.5, Math.max(L, A) * 0.5, mistura(m.c1, q.claro ? q.fu : NOITE, 0.45), 0.5)
      }
      const T = texto(c, m.titulo, SPACE, L * 0.84, v ? 5 : 3, v ? 150 : 190, 1)
      const S = m.sub ? texto(c, m.sub, MONO, L * 0.76, 1, v ? 36 : 40, 1.3) : null
      const [yl, y1, y2] = coluna(q, [logo ? 140 : 0, T.alt, S?.alt ?? 0], 40)
      // a falha: forte na entrada e uma recaída no meio
      const f1 = 1 - pr(e, 0.45, 0.65)
      const meio = D * 0.62
      const f2 = t > meio && t < meio + 0.3 ? 1 - (t - meio) / 0.3 : 0
      const falha = Math.max(f1, f2 * 0.8)
      const n = Math.floor(t * 22)
      const some = e < 0.12 || (falha > 0.5 && acaso(n + 3) < 0.16)
      const d = 7 + 40 * falha * (acaso(n) - 0.3)
      if (!some) {
        if (logo) poeLogo(c, logo, cx + d * 0.4, yl + 70, 380, 140, 1, q.atras)
        const cor = (dx: number, dy: number, k: string) => escreve(c, T, cx + dx, y1 + dy, k)
        c.save()
        c.globalCompositeOperation = sobre(q.tx) === '#ffffff' ? 'multiply' : 'screen'
        cor(-d, 0, m.c1)
        cor(d, falha * 5, m.c2)
        c.restore()
        c.globalAlpha = 1 - 0.35 * falha
        cor(0, 0, q.tx)
        c.globalAlpha = 1
        // fatias que escorregam para o lado
        const fatias = Math.round(9 * falha)
        for (let i = 0; i < fatias; i++) {
          const h = 10 + 56 * acaso(n * 7 + i)
          const y = y1 + (T.alt + 20) * acaso(n * 13 + i) - 10
          const dx = (acaso(n * 5 + i) - 0.5) * 260 * falha
          c.save()
          c.beginPath()
          c.rect(0, y, L, h)
          c.clip()
          c.fillStyle = foto ? alfa(q.fu, 0.85) : q.fu
          c.fillRect(0, y, L, h)
          escreve(c, T, cx + dx, y1, [m.c1, terceira(m), m.c2][i % 3])
          c.restore()
        }
      }
      if (S) {
        const cs = S.linhas.flatMap((l, i) => (i ? [' ', ...porLetras(l)] : porLetras(l)))
        const quantas = Math.round(cs.length * pr(e, 0.9, 0.8))
        usar(c, S.f, S.px)
        c.direction = S.dir ? 'rtl' : 'ltr'
        const inteira = c.measureText(cs.join('')).width
        const s = cs.slice(0, quantas).join('')
        const w = c.measureText(s).width
        c.fillStyle = noTom(q, terceira(m), 0.3)
        c.fillText(s, S.dir ? cx + inteira / 2 - w : cx - inteira / 2, y2 + S.px - S.ergue)
        c.direction = 'ltr'
        if (e > 0.8 && Math.floor(t * 2.4) % 2 === 0) c.fillRect(S.dir ? cx + inteira / 2 - w - 8 - S.px * 0.5 : cx - inteira / 2 + w + 8, y2 + S.px * 0.22, S.px * 0.5, S.px * 0.92)
      }
      // as linhas da tela, e uma faixa clara que desce
      c.fillStyle = 'rgba(0,0,0,.2)'
      for (let y = 0; y < A; y += 6) c.fillRect(0, y, L, 2)
      const yb = ((t * 0.28) % 1.3) * A - 160
      c.fillStyle = degrade(c, 0, yb, 0, yb + 160, 'rgba(255,255,255,0)', 'rgba(255,255,255,.05)', 'rgba(255,255,255,0)')
      c.fillRect(0, yb, L, 160)
    },
  },
  {
    id: 'digita',
    n: 'Digitação',
    lado: 'abre',
    dica: 'O título é digitado num campo, como um pedido para a IA',
    fontes: [JAKARTA_CAMPO, JAKARTA_LEVE],
    fam: 'letras',
    alta: true,
    cores: ['#8b5cff', '#1c9bff'],
    fundo: (m) => mistura(m.c1, NOITE, 0.93),
    desenha(q) {
      const { c, L, t, D, e, v, m, cx, cy, logo, foto } = q
      const F = JAKARTA_CAMPO
      if (foto) deFoto(q, 0.6)
      else luzes(q, q.fu, 0.4)
      const campo = sobre(q.tx) === '#ffffff' ? '#ffffff' : '#12101e'
      bordas(q, 0.6)
      const w = L * (v ? 0.86 : 0.68)
      const bt = v ? 104 : 96
      const T = texto(c, m.titulo, F, w - bt - 150, v ? 4 : 2, v ? 66 : 72, 1.22)
      const h = Math.max(bt + 48, T.alt + 84)
      const x = cx - w / 2
      const y = cy - h / 2
      const p = mola(pr(e, 0, 0.7))
      if (logo) {
        c.globalAlpha = chega(pr(e, 0.1, 0.5))
        poeLogo(c, logo, cx, y - 120, 360, 120, 1, q.atras)
        c.globalAlpha = 1
      }
      const letras = T.linhas.map(porLetras)
      const total = letras.reduce((a, l) => a + l.length, 0)
      // (a tradução leva o tempo do original, que é o do som)
      const { ini, dura } = tempoDigita(m.de ? [...m.de.titulo.trim().replace(/\s+/g, ' ')].length : total, D)
      const quantas = Math.round(total * pr(t, ini, dura))
      const clique = pr(t, ini + dura + 0.12, 0.35)
      c.save()
      c.translate(cx, cy)
      const z = (0.8 + 0.2 * p) * (1 - 0.018 * Math.sin(Math.PI * clique))
      c.scale(z, z)
      c.translate(-cx, -cy)
      c.globalAlpha = cl(p * 2)
      c.shadowColor = alfa(m.c1, 0.55 + 0.35 * clique)
      c.shadowBlur = 70 + 60 * Math.sin(Math.PI * clique)
      caixa(c, x, y, w, h, Math.min(h / 2, 62))
      c.fillStyle = alfa(campo, 0.94)
      c.fill()
      c.shadowColor = 'transparent'
      c.lineWidth = 3.5
      c.strokeStyle = degrade(c, x + w * (0.5 + 0.5 * Math.sin(t * 0.9)), y, x + w * (0.5 - 0.5 * Math.sin(t * 0.9)), y + h, m.c1, m.c2)
      c.stroke()
      // o texto e o cursor
      usar(c, T.f, T.px)
      c.direction = T.dir ? 'rtl' : 'ltr'
      c.fillStyle = q.tx
      let resta = quantas
      // (em árabe e hebraico, a frase começa na direita e o botão fica do outro lado)
      const x0 = T.dir ? x + w - 66 : x + 66
      let xc = x0
      let yc = cy - T.alt / 2 + T.lh * 0.5
      letras.forEach((l, n) => {
        const s = l.slice(0, Math.max(0, resta)).join('')
        const meio = cy - T.alt / 2 + (n + 0.5) * T.lh
        if (s) {
          const lar = c.measureText(s).width
          c.fillText(s, T.dir ? x0 - lar : x0, meio + T.px * 0.35 - T.ergue)
          xc = T.dir ? x0 - lar - 12 : x0 + lar + 7
          yc = meio
        }
        resta -= l.length
      })
      if (quantas < total || Math.floor(t * 2.2) % 2 === 0) {
        c.fillStyle = terceira(m)
        caixa(c, xc, yc - T.px * 0.55, 5, T.px * 1.1, 2.5)
        c.fill()
      }
      // o botão de enviar
      const bx = T.dir ? x + bt / 2 + 28 : x + w - bt / 2 - 28
      const rb = (bt / 2) * (1 - 0.16 * Math.sin(Math.PI * clique))
      const aceso = quantas > 0 ? 1 : 0.35
      c.globalAlpha *= aceso
      c.fillStyle = degrade(c, bx - rb, cy - rb, bx + rb, cy + rb, m.c1, m.c2)
      c.beginPath()
      c.arc(bx, cy, rb, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#ffffff'
      c.lineWidth = 7
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(bx, cy + 20)
      c.lineTo(bx, cy - 20)
      c.moveTo(bx - 18, cy - 3)
      c.lineTo(bx, cy - 21)
      c.lineTo(bx + 18, cy - 3)
      c.stroke()
      c.restore()
      // o anel do clique
      if (clique > 0 && clique < 1) {
        c.strokeStyle = alfa(m.c2, 0.8 * (1 - clique))
        c.lineWidth = 5
        c.beginPath()
        c.arc(bx, cy, bt / 2 + 80 * chega(clique), 0, Math.PI * 2)
        c.stroke()
      }
      if (m.sub) {
        const S = texto(c, m.sub, JAKARTA_LEVE, L * 0.7, 2, v ? 42 : 42, 1.35)
        const a = chega(pr(t, ini + dura + 0.3, 0.5))
        c.globalAlpha = 0.88 * a
        escreve(c, S, cx, y + h + 46 + 20 * (1 - a), q.tx)
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'marca',
    n: 'Logo',
    lado: 'abre',
    dica: 'O seu logo surge com luz e anéis; o nome entra embaixo',
    fontes: [SORA, SORA_LEVE, SORA_FORTE],
    fam: 'tema',
    cores: ['#3d5afe', '#7cf5ff'],
    fundo: (m) => mistura(m.c1, NOITE, 0.9),
    logo: true,
    desenha: (q) => marca(q),
  },
  {
    id: 'contagem',
    n: 'Contagem',
    lado: 'abre',
    dica: 'Números grandes até o vídeo começar',
    bom: 0.12,
    fontes: [ANTON, JAKARTA_BOTAO],
    fam: 'letras',
    cores: ['#ffcf33', '#1b1b2f', '#e8472b'],
    fundo: (m) => m.c1,
    tinta: (m) => (contraste(m.c2, m.cf) >= 2.5 ? m.c2 : sobre(m.cf)),
    desenha(q) {
      const { c, L, A, t, D, v, m, cx, cy, foto } = q
      const { n, passo } = tempoContagem(D)
      const i = Math.min(n - 1, Math.floor(t / passo))
      const p = (t - i * passo) / passo
      const fundo = i % 2 ? (m.cf ? m.c1 : m.c2) : q.fu
      const tinta = i % 2 ? ([m.ct, m.c1, m.c2].find((k) => k && contraste(k, fundo) >= 2.5) ?? sobre(fundo)) : q.tx
      if (foto) deFoto(q, 0.5)
      else cheio(q, fundo)
      const tom = foto ? q.tx : tinta
      // o ponteiro que varre a tela
      c.fillStyle = alfa(tom, 0.14)
      c.beginPath()
      c.moveTo(cx, cy)
      c.arc(cx, cy, Math.hypot(L, A), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p)
      c.fill()
      const R = Math.min(L, A) * 0.36
      c.lineWidth = 12
      c.strokeStyle = alfa(tom, 0.25)
      c.beginPath()
      c.arc(cx, cy, R, 0, Math.PI * 2)
      c.stroke()
      c.strokeStyle = foto ? tom : seLe(terceira(m), fundo, 2)
      c.lineCap = 'round'
      c.beginPath()
      c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p)
      c.stroke()
      const T = texto(c, String(n - i), ANTON, L, 1, Math.min(L, A) * 0.46, 1)
      c.save()
      c.translate(cx, cy)
      const z = 1 + 0.5 * (1 - freia(p * 2.4)) - 0.05 * p
      c.scale(z, z)
      escreve(c, T, 0, -T.alt / 2, tom)
      c.restore()
      if (q.logo) {
        c.globalAlpha = chega(pr(t, 0.15, 0.5))
        poeLogo(c, q.logo, cx, v ? cy - R - 170 : (cy - R) / 2, v ? 560 : 420, v ? 170 : 96, 1, foto ? q.atras : fundo)
        c.globalAlpha = 1
      }
      if (m.titulo) {
        const S = texto(c, m.titulo, JAKARTA_BOTAO, L * 0.8, v ? 2 : 1, v ? 52 : 50, 1.3)
        c.globalAlpha = chega(pr(t, 0.15, 0.5))
        escreve(c, S, cx, cy + R + (v ? 90 : 46), tom)
        c.globalAlpha = 1
      }
    },
  },
  // ---- encerramentos ----
  {
    id: 'inscreva',
    n: 'Inscreva-se',
    lado: 'fecha',
    dica: 'O botão de inscrição (ou de seguir, se for esse o convite) é clicado e o sininho toca',
    bom: 0.4,
    fontes: [JAKARTA, JAKARTA_BOTAO, JAKARTA_LEVE],
    cores: ['#ff2d46', '#ffb703'],
    fundo: (m) => mistura(m.c1, NOITE, 0.92),
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q)
      else luzes(q, q.fu, 0.42)
      bordas(q)
      const T = texto(c, m.titulo, JAKARTA, L * 0.82, v ? 3 : 2, v ? 104 : 116)
      const S = m.sub ? texto(c, m.sub, JAKARTA_LEVE, L * 0.7, 1, v ? 42 : 44, 1.3) : null
      const bh = v ? 150 : 140
      const [yl, y1, yb, y2] = coluna(q, [logo ? 150 : 0, T.alt, bh, S?.alt ?? 0], v ? 60 : 48)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0, 0.5))
        poeLogo(c, logo, cx, yl + 75, 400, 150, 1, q.atras)
        c.globalAlpha = 1
      }
      escreve(c, T, cx, y1, q.tx, { sobe: (i) => freia(pr(e, 0.05 + i * 0.06, 0.8)) })
      const clica = D * CLICA_INSCREVA
      const k = pr(t, clica, 0.32)
      const foi = t >= clica + 0.12
      const F = JAKARTA_BOTAO
      const [antes, depois] = noBotao(m)
      const B = texto(c, foi ? depois : antes, F, L * 0.6, 1, v ? 62 : 58, 1)
      const largura = (x: number) => x + (v ? 170 : 160)
      const w0 = largura(texto(c, antes, F, L * 0.6, 1, v ? 62 : 58, 1).w)
      const w1 = largura(texto(c, depois, F, L * 0.6, 1, v ? 62 : 58, 1).w) + 76
      const w = w0 + (w1 - w0) * vai(pr(t, clica + 0.1, 0.35))
      const p = mola(pr(e, 0.4, 0.7))
      const y = yb + bh / 2
      c.save()
      c.translate(cx, y)
      const z = p * (1 - 0.1 * Math.sin(Math.PI * k)) * (foi ? 1 : 1 + 0.018 * Math.sin(t * 5))
      c.scale(Math.max(0.001, z), Math.max(0.001, z))
      c.shadowColor = alfa(foi ? NOITE : m.c1, 0.6)
      c.shadowBlur = 60
      c.shadowOffsetY = 16
      caixa(c, -w / 2, -bh / 2, w, bh, bh / 2)
      c.fillStyle = foi ? CLICADO : degrade(c, -w / 2, 0, w / 2, 0, m.c1, mistura(m.c1, '#ffffff', 0.12))
      c.fill()
      c.shadowColor = 'transparent'
      const cor = foi ? '#191726' : sobre(m.c1)
      const ld = B.dir ? -1 : 1
      escreve(c, B, foi ? 38 * ld : 0, -B.alt / 2, cor)
      if (foi) {
        const s = Math.sin((t - clica) * 26) * 0.32 * Math.max(0, 1 - (t - clica - 0.15) / 1)
        c.save()
        c.translate(ld * (88 - w / 2), -4)
        c.translate(0, -26)
        c.rotate(s)
        c.translate(0, 26)
        // o sininho (numa cor que apareça no botão claro)
        c.fillStyle = [m.c2, m.c1].find((x) => contraste(x, CLICADO) >= 1.25) ?? cor
        c.beginPath()
        c.moveTo(-27, 18)
        c.quadraticCurveTo(-18, 8, -18, -6)
        c.bezierCurveTo(-18, -32, 18, -32, 18, -6)
        c.quadraticCurveTo(18, 8, 27, 18)
        c.closePath()
        c.fill()
        c.beginPath()
        c.arc(0, 24, 9, 0, Math.PI)
        c.fill()
        c.restore()
      }
      c.restore()
      // faíscas no clique
      const q2 = pr(t, clica + 0.05, 0.8)
      if (q2 > 0 && q2 < 1)
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + acaso(i) * 0.4
          const r = 90 + (200 + 260 * acaso(i + 9)) * chega(q2)
          c.fillStyle = alfa([q.tx, m.c2, terceira(m)][i % 3], 1 - q2)
          c.beginPath()
          c.arc(cx + Math.cos(a) * (w / 2 + r - 90), y + Math.sin(a) * r * 0.7, 9 * (1 - q2 * 0.7), 0, Math.PI * 2)
          c.fill()
        }
      // a mão que vem e clica
      const vem = vai(pr(t, clica - 0.8, 0.75))
      const vaiEmbora = vai(pr(t, clica + 0.4, 0.6))
      if (vem > 0 && vaiEmbora < 1) {
        c.save()
        c.globalAlpha = 1 - vaiEmbora
        c.translate(cx + w * 0.26 + (1 - vem) * L * 0.24, y + 20 + (1 - vem) * A * 0.3 + vaiEmbora * 120)
        const s = 1 - 0.14 * Math.sin(Math.PI * k)
        c.scale(2.7 * s, 2.7 * s)
        c.beginPath()
        for (const [px, py] of [[0, 0], [0, 30], [7.5, 23.5], [12.5, 35], [18, 32.5], [13, 21.5], [23, 21.5]]) c.lineTo(px, py)
        c.closePath()
        c.lineJoin = 'round'
        c.lineWidth = 5
        c.strokeStyle = '#14121d'
        c.stroke()
        c.fillStyle = '#ffffff'
        c.fill()
        c.restore()
      }
      if (S) {
        c.globalAlpha = 0.86 * chega(pr(e, 0.8, 0.6))
        escreve(c, S, cx, y2, q.tx)
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'proximo',
    n: 'Próximo vídeo',
    lado: 'fecha',
    dica: 'Dois espaços e um círculo para a tela final do YouTube',
    fontes: [SORA, SORA_LEVE],
    cores: ['#6d5ff0', '#36d6ff'],
    fundo: (m) => mistura(m.c1, NOITE, 0.9),
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q)
      else luzes(q, q.fu, 0.5)
      bordas(q, 0.4)
      const T = texto(c, m.titulo, SORA, L * 0.84, v ? 2 : 1, v ? 88 : 92)
      const yt = v ? A * 0.075 : A * 0.085
      escreve(c, T, cx, yt, q.tx, { sobe: (i) => freia(pr(e, i * 0.06, 0.8)) })
      // os espaços dos vídeos (16:9) e o do canal
      const w = v ? L * 0.8 : L * 0.4
      const h = (w * 9) / 16
      const y0 = v ? A * 0.2 : A * 0.27
      const onde = v ? [[cx - w / 2, y0], [cx - w / 2, y0 + h + 60]] : [[L * 0.075, y0], [L - L * 0.075 - w, y0]]
      onde.forEach(([x, y], i) => {
        const p = freia(pr(e, 0.3 + i * 0.14, 0.9))
        c.save()
        c.globalAlpha = cl(p * 1.3)
        c.translate(0, 90 * (1 - p))
        caixa(c, x, y, w, h, 28)
        c.fillStyle = alfa(q.tx, 0.07)
        c.fill()
        c.lineWidth = 5
        const g = t * 0.9 + i * 1.6
        c.strokeStyle = degrade(c, x + w * (0.5 + 0.5 * Math.cos(g)), y + h * (0.5 + 0.5 * Math.sin(g)), x + w * (0.5 - 0.5 * Math.cos(g)), y + h * (0.5 - 0.5 * Math.sin(g)), m.c2, alfa(m.c1, 0.15))
        c.stroke()
        // o triângulo do play, bem leve
        c.fillStyle = alfa(q.tx, 0.3)
        c.beginPath()
        c.moveTo(x + w / 2 - 26, y + h / 2 - 36)
        c.lineTo(x + w / 2 + 38, y + h / 2)
        c.lineTo(x + w / 2 - 26, y + h / 2 + 36)
        c.closePath()
        c.lineJoin = 'round'
        c.fill()
        c.restore()
      })
      const R = v ? 130 : 105
      const yc = v ? y0 + 2 * h + 60 + 60 + R : A - 66 - R
      const pc = mola(pr(e, 0.7, 0.7))
      const disco = () => {
        c.save()
        c.translate(cx, yc)
        c.scale(Math.max(0.001, pc), Math.max(0.001, pc))
        c.fillStyle = degrade(c, -R, -R, R, R, m.c1, m.c2)
        c.beginPath()
        c.arc(0, 0, R, 0, Math.PI * 2)
        c.fill()
        if (logo) {
          c.save()
          c.beginPath()
          c.arc(0, 0, R - 8, 0, Math.PI * 2)
          c.clip()
          cobre(c, logo, -R, -R, 2 * R, 2 * R)
          c.restore()
        }
        c.strokeStyle = alfa(terceira(m), 0.6 * (1 - ((t * 0.7) % 1)))
        c.lineWidth = 5
        c.beginPath()
        c.arc(0, 0, R + 60 * ((t * 0.7) % 1), 0, Math.PI * 2)
        c.stroke()
        c.restore()
      }
      if (logo) noLugar(c, cx, yc, disco)
      else disco()
      if (m.sub) {
        const S = texto(c, m.sub, SORA_LEVE, v ? L * 0.8 : L * 0.36, 1, v ? 40 : 38, 1.3)
        c.globalAlpha = 0.85 * chega(pr(e, 0.9, 0.6))
        if (v) escreve(c, S, cx, yc + R + 40, q.tx)
        else escreve(c, S, S.dir ? cx - R - 46 : cx + R + 46, yc - S.alt / 2, q.tx, { al: S.dir ? 'dir' : 'esq' })
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'obrigado',
    n: 'Obrigado',
    lado: 'fecha',
    dica: 'O agradecimento com confete e as suas redes',
    fontes: [SORA, SORA_MEIO],
    cores: ['#ff6a3d', '#ffd23f'],
    fundo: (m) => mistura(m.c1, NOITE, 0.9),
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q)
      else luzes(q, q.fu, 0.55)
      bordas(q)
      // confete caindo
      for (let i = 0; i < 70; i++) {
        const s = t - 0.35 - acaso(i) * 0.5
        if (s < 0) continue
        const x = L * acaso(i + 50) + 90 * Math.sin(s * 1.7 + i)
        const y = -60 + s * (190 + 260 * acaso(i + 20)) * (v ? 1.35 : 1)
        if (y > A + 40) continue
        c.save()
        c.translate(x, y)
        c.rotate(s * (2 + 3 * acaso(i + 7)) + i)
        c.scale(1, Math.cos(s * 5 + i))
        c.fillStyle = alfa([m.c1, m.c2, q.tx, terceira(m)][i % 4], 0.9)
        c.fillRect(-13, -7, 26, 14)
        c.restore()
      }
      respira(q, 0.03)
      const T = texto(c, m.titulo, SORA, L * 0.84, v ? 3 : 2, v ? 150 : 200)
      const S = m.sub ? texto(c, m.sub, SORA_MEIO, L * 0.7, 1, 46, 1.2) : null
      const [yl, y1, y2] = coluna(q, [logo ? 150 : 0, T.alt, S ? S.alt + 52 : 0], 44)
      if (logo) poeLogo(c, logo, cx, yl + 75, 420, 150, mola(pr(e, 0, 0.6)), q.atras)
      escreve(c, T, cx, y1, degrade(c, cx - T.w / 2, 0, cx + T.w / 2, 0, q.tx, noTom(q, m.c2, 0.35)), { sobe: (i) => freia(pr(e, 0.1 + i * 0.08, 0.9)) })
      if (S) {
        const p = mola(pr(e, 0.65, 0.6))
        c.save()
        c.translate(cx, y2 + (S.alt + 52) / 2)
        c.scale(Math.max(0.001, p), Math.max(0.001, p))
        caixa(c, -S.w / 2 - 52, -(S.alt + 52) / 2, S.w + 104, S.alt + 52, 99)
        c.fillStyle = m.c2
        c.fill()
        escreve(c, S, 0, -S.alt / 2, sobre(m.c2))
        c.restore()
      }
    },
  },
  {
    id: 'marcafim',
    n: 'Logo',
    lado: 'fecha',
    dica: 'O seu logo assina o vídeo e a luz se apaga',
    fontes: [SORA, SORA_LEVE, SORA_FORTE],
    cores: ['#3d5afe', '#7cf5ff'],
    fundo: (m) => mistura(m.c1, NOITE, 0.9),
    logo: true,
    desenha(q) {
      marca(q)
      // a luz se apaga no fim
      cheio(q, alfa(NOITE, vai(pr(q.t, q.D - Math.min(0.9, q.D / 4), Math.min(0.85, q.D / 4)))))
    },
  },
]

/** Nestes idiomas as letras se ligam, ou cada uma já é uma palavra: duas juntas diriam outra coisa. */
const UMA_SO = /^(ja|zh|ko|th|hi|ar)/
/** As iniciais do título. */
export function iniciais({ titulo, idioma: id }: Pick<ModeloVinheta, 'titulo' | 'idioma'>): string {
  const primeira = titulo.match(/\p{L}/u)?.[0] ?? ''
  if (id && UMA_SO.test(id) && !/\p{Script=Latin}/u.test(primeira)) return toques(titulo.slice(titulo.indexOf(primeira)))[0] ?? ''
  return titulo.trim().split(ENTRE_PALAVRAS).filter((x) => x.length > 2 || /^\p{Lu}/u.test(x)).slice(0, 2).map((x) => x[0]).join('').toLocaleUpperCase(id ?? 'pt-BR')
}
/** O logo (ou, sem ele, as iniciais do título) no centro de uma luz, com anéis que se abrem. */
function marca(q: Quadro) {
  const { c, L, A, t, e, v, m, cx, logo, foto } = q
  if (foto) deFoto(q)
  else cheio(q, q.fu)
  const luz = q.claro && !foto ? 0.5 : 1
  const T = m.titulo ? texto(c, m.titulo, SORA, L * 0.8, 2, v ? 84 : 84, 1.12) : null
  const S = m.sub ? texto(c, m.sub, SORA_LEVE, L * 0.7, 1, v ? 40 : 40, 1.3) : null
  const lado = Math.min(L, A) * (v ? 0.42 : 0.36)
  const [y0, y1, y2] = coluna(q, [lado, T?.alt ?? 0, S?.alt ?? 0], 42)
  const y = y0 + lado / 2
  c.save()
  if (luz === 1) c.globalCompositeOperation = 'screen'
  bolha(c, cx, y, Math.max(L, A) * 0.55, m.c1, 0.75 * luz * chega(pr(e, 0, 0.9)))
  bolha(c, cx, y, lado * 1.5, m.c2, 0.5 * chega(pr(e, 0.15, 0.7)))
  // raios que giram devagar
  c.translate(cx, y)
  c.rotate(t * 0.12)
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6)
    c.fillStyle = degrade(c, 0, 0, 0, -Math.max(L, A) * 0.6, alfa(terceira(m), 0.2 * chega(pr(e, 0.2, 1))), alfa(terceira(m), 0))
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-lado * 0.24, -Math.max(L, A) * 0.6)
    c.lineTo(lado * 0.24, -Math.max(L, A) * 0.6)
    c.fill()
  }
  c.restore()
  bordas(q, 0.6)
  for (let i = 0; i < 3; i++) {
    const p = pr(e, 0.25 + i * 0.17, 1.2)
    if (p <= 0 || p >= 1) continue
    c.strokeStyle = alfa(m.c2, 0.6 * (1 - p))
    c.lineWidth = 10 * (1 - p) + 1
    c.beginPath()
    c.arc(cx, y, lado * (0.45 + 1.3 * chega(p)), 0, Math.PI * 2)
    c.stroke()
  }
  const p = mola(pr(e, 0.12, 0.75))
  c.save()
  c.translate(cx, y)
  c.scale(Math.max(0.001, p), Math.max(0.001, p))
  c.rotate(-0.25 * (1 - freia(pr(e, 0.12, 0.8))))
  c.shadowColor = alfa(NOITE, 0.55)
  c.shadowBlur = 50
  c.shadowOffsetY = 20
  if (logo) poeLogo(c, logo, 0, 0, lado * 1.7, lado * 0.92, 1, q.atras)
  else {
    const k = lado * 0.78
    caixa(c, -k / 2, -k / 2, k, k, k * 0.27)
    c.fillStyle = degrade(c, -k / 2, -k / 2, k / 2, k / 2, m.c1, m.c2)
    c.fill()
    c.shadowColor = 'transparent'
    const I = texto(c, fixa(m, 'iniciais', iniciais(m) || '★'), SORA_FORTE, k * 0.8, 1, k * 0.44, 1)
    escreve(c, I, 0, -I.alt / 2, sobre(mistura(m.c1, m.c2, 0.5)))
    // o reflexo que passa
    c.save()
    caixa(c, -k / 2, -k / 2, k, k, k * 0.27)
    c.clip()
    const b = -k + 2 * k * vai(pr(e, 0.8, 0.9))
    c.fillStyle = degrade(c, b - k * 0.2, 0, b + k * 0.2, k * 0.1, 'rgba(255,255,255,0)', 'rgba(255,255,255,.45)', 'rgba(255,255,255,0)')
    c.fillRect(-k / 2, -k / 2, k, k)
    c.restore()
  }
  c.restore()
  if (T) escreve(c, T, cx, y1, q.tx, { sobe: (i) => freia(pr(e, 0.65 + i * 0.07, 0.9)) })
  if (S) {
    c.globalAlpha = 0.82 * chega(pr(e, 1.05, 0.6))
    escreve(c, S, cx, y2, q.tx)
    c.globalAlpha = 1
  }
}

/** Todos: as aberturas por família e, no fim, os encerramentos. */
export const MODELOS: Modelo[] = [...FAMILIAS.flatMap(([f]) => [...DAQUI, ...MODERNAS, ...CINEMA, ...LETRAS, ...PAPEL, ...RETRO, ...TECH, ...TEMAS].filter((x) => x.fam === f)), ...DAQUI.filter((x) => x.lado === 'fecha')]
/** O modelo de uma vinheta: um dos prontos ou a arte da pessoa, que vai junto com ela. */
export const modeloDe = (m: string | Pick<ModeloVinheta, 'id' | 'arte'>): Modelo =>
  typeof m !== 'string' && m.arte ? modeloDaArte(m.arte) : (MODELOS.find((x) => x.id === (typeof m === 'string' ? m : m.id)) ?? MODELOS[0])

/** Prepara o quadro de 1920×1080 (ou 1080×1920) na tela W×H e chama quem desenha nele. */
function noQuadro(c: C, W: number, H: number, t: number, D: number, m: ModeloVinheta, img: ImagensModelo, desenha: (q: Quadro) => void) {
  const v = H > W * 1.05
  const [L, A] = v ? [1080, 1920] : [1920, 1080]
  const T = Math.max(0, Math.min(D, t))
  usarIdioma(m.idioma)
  usarLugar()
  c.save()
  try {
    // (o quadro de destino pode ter outra proporção: preenche, e o que sobra fica de fora)
    const k = Math.max(W / L, H / A)
    c.translate((W - L * k) / 2, (H - A * k) / 2)
    c.scale(k, k)
    c.beginPath()
    c.rect(0, 0, L, A)
    c.clip()
    const M = modeloDe(m)
    const fila: LogoSolto[] | undefined = M.solta ? [] : undefined
    if (m.lugar) usarLugar({ ...m.lugar, L, A, T: c.getTransform(), fila })
    const ok = (im?: HTMLImageElement | null) => (im && im.complete && im.naturalWidth ? im : null)
    const foto = ok(img.foto)
    const { cf: fu, ct } = coresDoFundo(M, m)
    const tx = m.ct ?? (foto && !M.emoldura ? '#ffffff' : ct)
    desenha({ c, L, A, cx: L / 2, cy: A / 2, v, t: T, D, e: T / Math.min(1, D / 4), m, fu, tx, claro: sobre(fu) !== '#ffffff', atras: foto && !M.emoldura ? (sobre(tx) === '#ffffff' ? '#ececec' : '#1d1d26') : fu, logo: ok(img.logo), foto })
    usarLugar()
    for (const f of fila ?? []) {
      c.save()
      c.setTransform(f.T)
      c.globalAlpha = f.a
      f.pinta()
      c.restore()
    }
  } finally {
    usarIdioma()
    usarLugar()
    c.restore()
  }
}
/** Desenha o modelo no instante t (s) de uma vinheta de D segundos, ocupando a tela W×H inteira. */
export function desenharModelo(c: C, W: number, H: number, t: number, D: number, m: ModeloVinheta, img: ImagensModelo = {}) {
  noQuadro(c, W, H, t, D, m, img, (q) => modeloDe(m).desenha(q))
}

/** O título por cima do vídeo ou da imagem da pessoa: só ele e um escuro suave atrás (o resto fica transparente). */
export function desenharTitulo(c: C, W: number, H: number, t: number, D: number, m: ModeloVinheta) {
  noQuadro(c, W, H, t, D, m, {}, (q) => {
    const { L, A, cx, e, v } = q
    if (!m.titulo.trim() && !m.sub.trim()) return
    const larg = L * (v ? 0.84 : 0.74)
    const T = texto(c, m.titulo, SORA_FORTE, larg, v ? 4 : 2, v ? 112 : 124, 1.1)
    const S = m.sub.trim() ? texto(c, m.sub, JAKARTA_LEVE, larg, 2, v ? 46 : 48, 1.3) : null
    // em pé, no meio e acima da legenda; deitado, no canto de baixo
    const al = v ? 'meio' : T.dir ? 'dir' : 'esq'
    const x = v ? cx : T.dir ? L * 0.935 : L * 0.065
    const y2 = A * (v ? 0.8 : 0.91) - (S?.alt ?? 0)
    const y1 = y2 - (S ? 20 : 0) - T.alt
    const k = chega(pr(e, 0, 0.7))
    const cor = m.ct ?? '#ffffff'
    const veu = sobre(cor) === '#ffffff' ? '#ffffff' : NOITE
    cheio(q, degrade(c, 0, Math.max(0, y1 - A * 0.24), 0, A, alfa(veu, 0), alfa(veu, 0.62 * k), alfa(veu, 0.84 * k)))
    const w = (v ? 170 : 150) * freia(pr(e, 0.15, 0.8))
    const xf = al === 'meio' ? x - w / 2 : al === 'dir' ? x - w : x
    c.fillStyle = degrade(c, xf, 0, xf + Math.max(1, w), 0, m.c1, m.c2)
    caixa(c, xf, y1 - 40, w, 11, 6)
    c.fill()
    escreve(c, T, x, y1, cor, { al, sobe: (i) => freia(pr(e, 0.25 + i * 0.07, 0.95)) })
    if (S) {
      const s = chega(pr(e, 0.75, 0.7))
      c.globalAlpha = 0.9 * s
      escreve(c, S, x, y2 + 22 * (1 - s), cor, { al })
      c.globalAlpha = 1
    }
  })
}
/** Quando o título acaba de entrar (s): dali em diante ele fica parado. */
export const tituloParado = (v: Pick<Vinheta, 'modelo' | 'dur'>) =>
  Math.max(1.45, 1.2 + 0.07 * v.modelo.titulo.trim().split(ENTRE_PALAVRAS).length) * Math.min(1, v.dur / 4)
/** O que se desenha da vinheta no instante t: o modelo inteiro ou, com um arquivo da pessoa, só o título por cima dele. */
export function desenharVinheta(c: C, W: number, H: number, t: number, v: Pick<Vinheta, 'modelo' | 'midia' | 'dur'>, img: ImagensModelo = {}) {
  if (!v.midia) desenharModelo(c, W, H, t, v.dur, v.modelo, img)
  else if (v.midia.titulo) desenharTitulo(c, W, H, t, v.dur, v.modelo)
}
/** Tudo o que está escrito nela no instante t, onde está cada texto e onde está a logo (px do quadro W×H). E as palavras que são do modelo. */
export function vinhetaEscrito(v: Pick<Vinheta, 'modelo' | 'midia' | 'dur'>, W: number, H: number, t: number, img: ImagensModelo = {}) {
  fixas.clear()
  const { textos, imagens } = doZero(() => anotar(W, H, (c) => desenharVinheta(c, W, H, t, v, img), new Set(img.logo ? [img.logo] : [])))
  return { textos, logo: imagens.length ? imagens.reduce(juntos) : null, fixas: new Map(fixas) }
}
/** Tem o que desenhar por cima (ou no lugar) do arquivo. */
export const temDesenho = (v: Pick<Vinheta, 'midia'>) => !v.midia || !!v.midia.titulo
/** Um instante em que tudo já entrou (a miniatura parada). */
export const instanteBom = (m: Parameters<typeof modeloDe>[0], D: number) => D * (modeloDe(m).bom ?? 0.8)

/** As fontes do desenho da vinheta, prontas para o canvas (na exportação, o primeiro quadro já sai com elas). */
export async function fontesDaVinheta({ modelo: m, midia }: Pick<Vinheta, 'modelo' | 'midia'>): Promise<void> {
  const fontes = !midia ? modeloDe(m).fontes : midia.titulo ? [SORA_FORTE, JAKARTA_LEVE] : []
  await ligarFontes(fontes)
  if (!m.idioma || !fontes.length) return
  // (as letras das outras escritas vêm em arquivos à parte, às vezes de outra fonte)
  for (const f of fontes)
    for (const s of [m.titulo, m.sub, ...(m.id === 'inscreva' && !midia ? noBotao(m) : [])]) {
      const x = f.caixa ? s.toLocaleUpperCase(m.idioma) : s
      pedir(letraNo(f, x, m.idioma), x)
    }
  await letrasProntas()
  esquecerMedidas()
}
export const fontesDoModelo = (m: Parameters<typeof modeloDe>[0]) => ligarFontes(modeloDe(m).fontes)
async function ligarFontes(fontes: Letra[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all(
    fontes.map(async (f) => {
      const fam = fonteMo(f.id)
      await ligarFonte(fam)
      await document.fonts.load(f.peso + ' 40px "' + fam.fam + '"').catch(() => undefined)
    }),
  )
}
