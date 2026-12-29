// Os campos da abertura e do encerramento (aba Abertura): a duração, os textos, as cores, o logo e o fundo do modelo e o que dá para
// ajustar num vídeo ou numa imagem. Aparecem nos modelos prontos, no arquivo da pessoa e no que a IA cria.
import { useEffect, useState, type CSSProperties } from 'react'
import type { LadoVinheta, MidiaVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { Traco } from './ControleVoz'
import { ehDaIA } from './iaIntro'
import { abrirJanelaImagem } from './janelaImagemEstado'
import { Chave, Regua } from './PecasMeio'
import { useEditor } from './store'
import { modeloDe } from './vinhetaDesenho'
import { coresDoModelo, limitesDur, mostrarVinheta, mudarModelo, mudarVinheta } from './vinhetas'

/** (com espaço fixo: o número nunca se separa do s) */
export const segundos = (s: number) => s.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '\u00a0s'

export const IC_DUR = 'M12 7.5V12l3 2M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z'
export const IC_LOGO = 'M12 3.5l2.4 5.1 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.3l5.6-.7z'
export const IC_FOTO = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'
const IC_X = 'M7 7l10 10M17 7L7 17'
const IC_INICIO = 'M6 5v14M10 12h10M15 7l5 5-5 5'

/** Quantos segundos ela tem: a régua e os tempos mais usados. */
export function Duracao({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const [min, max] = limitesDur(v)
  const muda = (dur: number) => {
    mudarVinheta(lado, { dur })
    mostrarVinheta(lado)
  }
  const prontos = v.midia?.video ? [] : lado === 'abre' ? [3, 4, 5, 8, 10] : [4, 6, 8, 10, 15]
  return (
    <div className="intdur">
      <Regua d={IC_DUR} nome="Duração" txt={segundos(v.dur)} v={v.dur} min={min} max={max} step={v.midia?.video ? 0.1 : 0.5} mudar={muda} />
      {prontos.length > 0 && (
        <div role="group" aria-label="Durações prontas">
          {prontos.map((s) => (
            <button key={s} type="button" aria-pressed={v.dur === s} onClick={() => muda(s)}>
              {s} s
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Textos({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const abre = lado === 'abre'
  const muda = (p: Partial<ModeloVinheta>) => {
    mudarModelo(lado, p)
    mostrarVinheta(lado)
  }
  return (
    <>
      <label className="mecampo">
        <span>{abre ? 'Título' : 'Chamada'}</span>
        <input type="text" value={v.modelo.titulo} maxLength={90} placeholder={abre ? 'O nome do vídeo' : 'O que dizer no fim'} onChange={(e) => muda({ titulo: e.target.value })} />
      </label>
      <label className="mecampo">
        <span>{abre ? 'Subtítulo' : 'Texto menor'}</span>
        <input type="text" value={v.modelo.sub} maxLength={90} placeholder={abre ? 'O canal ou o episódio' : '@seucanal'} onChange={(e) => muda({ sub: e.target.value })} />
      </label>
    </>
  )
}

// ---------- as cores ----------
const PARES: [string, string, string][] = [
  ['Violeta e azul', '#7a5cff', '#19b4ff'],
  ['Rosa e laranja', '#ff4f8b', '#ff9a3d'],
  ['Verde e limão', '#0fb58a', '#c6f23c'],
  ['Vermelho e amarelo', '#ff3b3b', '#ffd23f'],
  ['Grafite e branco', '#3b4054', '#eef0f7'],
]
const EM_HEX = (n: number[]) => '#' + n.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')
/** As duas cores vivas que mais aparecem numa imagem (null = ela é quase toda cinza). */
async function coresDaImagem(src: string): Promise<[string, string] | null> {
  const im = new Image()
  im.src = src
  await im.decode()
  const c = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }).getContext('2d', { willReadFrequently: true })!
  c.drawImage(im, 0, 0, 48, 48)
  const { data } = c.getImageData(0, 0, 48, 48)
  const faixas = Array.from({ length: 18 }, () => [0, 0, 0, 0])
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4)
    const max = Math.max(r, g, b)
    const d = max - Math.min(r, g, b)
    if (a < 128 || max < 50 || d < 36) continue
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    const peso = (d / max) * (max / 255)
    const f = faixas[Math.floor(h * 3) % 18]
    f[0] += r * peso
    f[1] += g * peso
    f[2] += b * peso
    f[3] += peso
  }
  const total = faixas.reduce((s, f) => s + f[3], 0)
  if (total < 12) return null
  // mais viva e mais clara que a média: a do vídeo costuma ser apagada
  const cor = (f: number[]) => {
    const [r, g, b] = f.slice(0, 3).map((x) => x / f[3])
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const k = 235 / max
    return EM_HEX([r, g, b].map((x) => (max - (max - x) * Math.min(3, (max * 0.78) / Math.max(1, max - min))) * k))
  }
  const [a, ...resto] = faixas.map((f, i) => ({ f, i })).sort((x, y) => y.f[3] - x.f[3])
  const longe = resto.find(({ f, i }) => f[3] > total * 0.04 && Math.min(Math.abs(i - a.i), 18 - Math.abs(i - a.i)) >= 2)
  const c1 = cor(a.f)
  return [c1, longe ? cor(longe.f) : '#ffffff']
}
function useCoresDe(src?: string | null): [string, string] | null {
  const [cores, setCores] = useState<{ src: string; c: [string, string] | null } | null>(null)
  useEffect(() => {
    if (!src) return
    let vivo = true
    coresDaImagem(src).then((c) => vivo && setCores({ src, c }), () => undefined)
    return () => {
      vivo = false
    }
  }, [src])
  return src && cores?.src === src ? cores.c : null
}

export function Paleta({ lado, m }: { lado: LadoVinheta; m: ModeloVinheta }) {
  const doVideo = useCoresDe(useEditor((s) => s.fontes[0]?.thumb))
  const doLogo = useCoresDe(m.logo?.url)
  const usa = (c1: string, c2: string) => {
    mudarModelo(lado, { c1, c2 })
    mostrarVinheta(lado)
  }
  const [a, b] = modeloDe(m.id).cores
  const lista: [string, string, string][] = [['Cores do modelo', a, b]]
  if (doLogo) lista.push(['Cores do seu logo', ...doLogo])
  if (doVideo) lista.push(['Cores do seu vídeo', ...doVideo])
  lista.push(...PARES)
  const on = lista.findIndex(([, x, y], i) => x === m.c1 && y === m.c2 && (i > 0 || coresDoModelo(m)))
  return (
    <div className="mecor intcores">
      <span>Cores</span>
      <div role="radiogroup" aria-label="Cores">
        {lista.map(([dica, c1, c2], i) => (
          <button key={dica} type="button" role="radio" aria-checked={i === on} title={dica} aria-label={dica} style={{ '--c': c1, '--d': c2 } as CSSProperties} onClick={() => usa(c1, c2)} />
        ))}
        <span className={'intduas' + (on < 0 ? ' on' : '')}>
          <label title="Escolher a primeira cor" style={{ '--c': m.c1 } as CSSProperties}>
            <input type="color" aria-label="Primeira cor" value={m.c1} onChange={(e) => usa(e.target.value, m.c2)} />
          </label>
          <label title="Escolher a segunda cor" style={{ '--c': m.c2 } as CSSProperties}>
            <input type="color" aria-label="Segunda cor" value={m.c2} onChange={(e) => usa(m.c1, e.target.value)} />
          </label>
        </span>
      </div>
    </div>
  )
}

// ---------- logo e fundo ----------
export function Imagem({ lado, k, nome, d, m }: { lado: LadoVinheta; k: 'logo' | 'foto'; nome: string; d: string; m?: MidiaVinheta }) {
  return (
    <span className={'intimg' + (m ? ' tem' : '')}>
      <button
        type="button"
        title={m ? 'Trocar' : k === 'logo' ? 'Pôr o seu logo no modelo' : 'Pôr uma foto atrás do modelo'}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          abrirJanelaImagem(lado, k, r.left + r.width / 2, r.top)
        }}
      >
        {m ? <img src={m.url} alt="" /> : <Traco d={d} />}
        <span>{m ? nome : k === 'logo' ? 'Pôr logo' : 'Pôr fundo'}</span>
      </button>
      {m && (
        <button
          type="button"
          className="intx"
          title={'Tirar ' + (k === 'logo' ? 'o logo' : 'o fundo')}
          aria-label={'Tirar ' + (k === 'logo' ? 'o logo' : 'o fundo')}
          onClick={() => {
            mudarModelo(lado, { [k]: undefined })
            mostrarVinheta(lado)
          }}
        >
          <Traco d={IC_X} />
        </button>
      )}
    </span>
  )
}

/** O que dá para ajustar no arquivo: onde o vídeo começa, a aproximação da imagem e o título por cima. */
export function DoArquivo({ lado, v, m, dentro }: { lado: LadoVinheta; v: Vinheta; m: MidiaVinheta; dentro: boolean }) {
  const muda = (p: Partial<MidiaVinheta>) => {
    mudarVinheta(lado, { midia: { ...m, ...p } })
    mostrarVinheta(lado)
  }
  const total = m.dur ?? 0
  // (o que a IA fez é do tamanho da vinheta: escolher o começo só importa com ela mais curta que o vídeo)
  const temOnde = !ehDaIA(v) || total - v.dur > 0.05 || !!m.mi
  return (
    <div className="intaj">
      {!dentro && <Duracao lado={lado} v={v} />}
      {m.video && total > 1.5 && temOnde && (
        <Regua d={IC_INICIO} nome="Começa em" nota={'O vídeo tem ' + segundos(total)} txt={segundos(m.mi ?? 0)} v={m.mi ?? 0} min={0} max={Math.max(0.5, Math.floor((total - 1) * 10) / 10)} step={0.1} mudar={(mi) => muda({ mi })} />
      )}
      <div className="intchaves">
        {!m.video && (
          <Chave on={m.zoom !== false} rotulo="A imagem se aproxima bem devagar" mudar={(zoom) => muda({ zoom })}>
            Zoom lento
          </Chave>
        )}
        <Chave on={!!m.titulo} rotulo="Título e subtítulo por cima da imagem" mudar={(titulo) => muda({ titulo })}>
          Título por cima
        </Chave>
      </div>
      {m.titulo && (
        <>
          <Textos lado={lado} v={v} />
          <Paleta lado={lado} m={v.modelo} />
        </>
      )}
    </div>
  )
}
