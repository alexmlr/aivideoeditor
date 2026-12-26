// As cenas das funções de IA que ainda vão chegar (Legendas animadas, Intro e Para publicar): à esquerda, o que elas recebem; à direita,
// o que devolvem. A moldura e as cores são as de CenaIA (painelVoz.css); os dois lados vão de 14 a 134 e de 226 a 346.
import type { ReactNode } from 'react'
import { barra, circulo, estrela, fala } from './desenhosVoz'

const cx = (x: number, y: number, w: number, h: number, r: number, cls = 'f') => <rect className={cls} x={x} y={y} width={w} height={h} rx={r} />
/** Palavras de uma legenda, lado a lado. As acesas (cor de destaque) são maiores. */
const palavras = (x: number, y: number, larg: number[], acesas: number[] = [], cls = 'pal') => {
  let em = x
  return larg.map((w, i) => {
    const a = acesas.includes(i)
    const r = <rect key={i} className={a ? 'cheio' : cls} x={em} y={y - (a ? 6 : 4)} width={w} height={a ? 12 : 8} rx={a ? 5 : 4} />
    em += w + 6
    return r
  })
}
/** Uma pessoa no quadro: a cabeça no centro x, com os ombros até a base. */
const pessoa = (x: number, base: number) => <path className="n" d={circulo(x, base - 38, 9) + `M${x - 21} ${base}c2-15 10-22 21-22s19 7 21 22`} />
const SETA = <path className="fluxo" d="M202 52h14" />
const certo = (x: number, y: number) => <path className="ia2" d={`M${x - 4} ${y}l3 3.2 5.5-6`} />
const batida = fala([[0, 5, 1], [6, 11, 0.62], [12, 19, 0.8]])

const pilula = (x: number, y: number, w: number, t: string, on?: boolean) => (
  <>
    {cx(x, y, w, 28, 14, on ? 'cheio' : 'f')}
    <text className={on ? 'on' : undefined} x={x + w / 2} y={y + 19} style={{ fontSize: 14 }}>
      {t}
    </text>
  </>
)

export const CENAS_LEGENDA: Record<string, ReactNode> = {
  // a legenda toda igual → as palavras fortes acesas
  chave: (
    <>
      {cx(14, 12, 120, 80, 14)}
      {palavras(27, 56, [24, 40, 18])}
      {palavras(35, 74, [42, 30])}
      {SETA}
      {cx(226, 12, 120, 80, 14)}
      {palavras(239, 56, [24, 40, 18], [1])}
      {palavras(247, 74, [42, 30], [0])}
      <path className="p" d="M300 21v9M284 26l4 6M316 26l-4 6" />
    </>
  ),
  // a frase → a frase com o emoji que combina
  emojis: (
    <>
      {cx(14, 12, 120, 80, 14)}
      {palavras(29, 74, [34, 26, 18])}
      {SETA}
      {cx(226, 12, 120, 80, 14)}
      {palavras(241, 74, [34, 26, 18])}
      <path className="cheio semtraco" d={circulo(286, 40, 17)} />
      <path className="ia2" d="M280 36h.1M292 36h.1M278.5 43c2 3.4 4.4 5 7.5 5s5.5-1.6 7.5-5" />
    </>
  ),
  // o nome errado → o nome certo
  revisar: (
    <>
      {pilula(14, 24, 120, 'joao silva')}
      <path className="e" d="M36 64q4-5 8 0t8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0" />
      {palavras(34, 82, [30, 44], [], 'pal fraca')}
      {SETA}
      {pilula(226, 24, 120, 'João Silva', true)}
      {palavras(246, 82, [30, 44], [], 'pal fraca')}
      <path className="p" d="M279 63l5 5 9-10" />
    </>
  ),
  // uma legenda → a mesma em outros idiomas
  idiomas: (
    <>
      {pilula(14, 38, 120, 'Olá, tudo bem?')}
      <path className="fluxo" d="M200 52C212 52 204 18 217 18M202 52h14M200 52C212 52 204 86 217 86" />
      {pilula(226, 4, 120, 'Hi, how are you?', true)}
      {pilula(226, 38, 120, 'Hola, ¿qué tal?', true)}
      {pilula(226, 72, 120, 'Salut, ça va ?', true)}
    </>
  ),
  // a linha que não cabe → duas linhas que fazem sentido
  quebra: (
    <>
      {cx(26, 12, 96, 80, 14)}
      {palavras(3, 68, [16], [], 'pal errada')}
      {palavras(25, 68, [22, 28, 32])}
      {palavras(131, 68, [16], [], 'pal errada')}
      {SETA}
      {cx(238, 12, 96, 80, 14)}
      {palavras(252, 58, [16, 22, 18], [0, 1, 2])}
      {palavras(256, 75, [28, 26], [0, 1])}
    </>
  ),
  // o vídeo e a legenda separados → um vídeo só
  mp4: (
    <>
      {cx(14, 6, 74, 56, 11)}
      {pessoa(51, 61)}
      {cx(40, 72, 94, 26, 10)}
      {palavras(51, 85, [26, 18, 20])}
      {SETA}
      {cx(226, 8, 120, 88, 14)}
      {pessoa(286, 74)}
      {palavras(247, 82, [30, 22, 14], [0, 1, 2])}
    </>
  ),
}

const LOGO = 'M0-19L19 0 0 19-19 0z'

export const CENAS_INTRO: Record<string, ReactNode> = {
  // o que foi falado → títulos para escolher
  titulo: (
    <>
      {cx(14, 12, 120, 80, 14)}
      <path className="v" d="M32 32h78M32 46h56M32 60h84M32 74h40" />
      {SETA}
      {cx(226, 6, 120, 28, 10, 'cheio')}
      {palavras(258, 20, [40, 30], [], 'pal clara')}
      {certo(242, 20)}
      {cx(226, 40, 120, 26, 10)}
      {palavras(258, 53, [26, 48])}
      {cx(226, 72, 120, 26, 10)}
      {palavras(258, 85, [50, 18])}
      <path className="n" d={circulo(242, 53, 4.5) + circulo(242, 85, 4.5)} />
    </>
  ),
  // as frases mais fortes, no meio do vídeo → antes da vinheta
  gancho: (
    <>
      {[14, 45, 107].map((x) => <g key={x}>{cx(x, 38, 27, 28, 7)}</g>)}
      {cx(76, 38, 27, 28, 7, 'cheio')}
      <path className="p" d="M89.5 14v14M84 23l5.5 5.5 5.5-5.5" />
      {SETA}
      {cx(226, 32, 32, 40, 9, 'cheio')}
      <path className="ia2" d="M244 40l-7 12h9l-6 11" />
      {cx(263, 38, 24, 28, 7)}
      <path className="v" d="M271.5 46.5v11l8-5.5z" />
      {cx(292, 38, 24, 28, 7)}
      {cx(321, 38, 25, 28, 7)}
    </>
  ),
  // o assunto do vídeo → a tela final com a chamada
  chamada: (
    <>
      {cx(14, 12, 120, 80, 14)}
      <path className="v" d="M32 32h84M32 46h62M32 60h78M32 74h46" />
      {SETA}
      {cx(226, 8, 120, 88, 14)}
      {palavras(250, 30, [38, 28])}
      {cx(246, 46, 80, 28, 9, 'cheio')}
      <text className="on" x={286} y={64.5} style={{ fontSize: 12 }}>
        Inscrever-se
      </text>
      <path className="bola" d="M316 66l5.5 20 4.5-7.5 8-2.5z" />
    </>
  ),
  // a vinheta → a música do tamanho dela, com a batida no título
  trilha: (
    <>
      {cx(14, 12, 120, 80, 14)}
      {palavras(38, 46, [42, 24])}
      {palavras(52, 64, [44], [], 'pal fraca')}
      {SETA}
      <path className="p" d={Array.from({ length: 19 }, (_, i) => (batida(i) ? barra(226 + i * 6.6, batida(i) * 26, 62) : '')).join('')} />
      <path className="n tracejada" d="M239 6v94" />
      <path className="v" d="M262 24V8l16-3v16" />
      <path className="v cheia" d={circulo(258, 24, 4) + circulo(274, 21, 4)} />
    </>
  ),
  // o logo parado → o logo entrando com movimento
  logo: (
    <>
      {cx(14, 12, 120, 80, 14)}
      <path className="f" transform="translate(74 52)" d={LOGO} />
      {SETA}
      {cx(226, 12, 120, 80, 14)}
      <path className="n" opacity=".45" transform="translate(262 52) scale(.62)" d={LOGO} />
      <path className="n" opacity=".8" transform="translate(276 52) scale(.8)" d={LOGO} />
      <path className="cheio semtraco" transform="translate(298 52)" d={LOGO} />
      <path className="cheio semtraco" d={estrela(326, 28, 6) + estrela(332, 76, 4) + estrela(272, 24, 4)} />
    </>
  ),
}

export const CENAS_PUBLICAR: Record<string, ReactNode> = {
  // o vídeo inteiro, com os melhores trechos → três cortes em pé
  reels: (
    <>
      {cx(14, 30, 120, 44, 10)}
      {cx(32, 30, 22, 44, 5, 'cheio')}
      {cx(72, 30, 16, 44, 5, 'cheio')}
      {cx(104, 30, 20, 44, 5, 'cheio')}
      {SETA}
      {cx(226, 16, 36, 72, 9, 'cheio')}
      {cx(268, 16, 36, 72, 9, 'cheio')}
      {cx(310, 16, 36, 72, 9, 'cheio')}
      <path className="ia2" d="M240 45v14l11-7zM282 45v14l11-7zM324 45v14l11-7z" />
    </>
  ),
  // o que foi falado → o título, a descrição e os capítulos com tempo
  titulos: (
    <>
      <path className="v" d="M20 24h104M20 43h72M20 62h96M20 81h58" />
      {SETA}
      {cx(226, 6, 120, 28, 10, 'cheio')}
      {palavras(238, 20, [44, 28], [], 'pal clara')}
      {palavras(228, 50, [58, 40], [], 'pal fraca')}
      {pilula(226, 66, 56, '0:00')}
      {pilula(290, 66, 56, '1:24')}
    </>
  ),
  // a fala → a mesma fala em outro idioma, com a mesma voz
  traducao: (
    <>
      {pilula(14, 14, 120, 'Bom dia!')}
      <path className="v" d={Array.from({ length: 19 }, (_, i) => (batida(i) ? barra(17 + i * 6.4, batida(i) * 24, 74) : '')).join('')} />
      {SETA}
      {pilula(226, 14, 120, 'Good morning!', true)}
      <path className="p" d={Array.from({ length: 19 }, (_, i) => (batida(i) ? barra(229 + i * 6.4, batida(i) * 24, 74) : '')).join('')} />
    </>
  ),
}
