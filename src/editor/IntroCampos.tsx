// Os campos da abertura e do encerramento (aba Abertura): a duração, os textos, as cores, o logo e o fundo do modelo e o que dá para
// ajustar num vídeo ou numa imagem. Aparecem nos modelos prontos, no arquivo da pessoa e no que a IA cria.
import type { CSSProperties } from 'react'
import type { LadoVinheta, MidiaVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { Traco } from './ControleVoz'
import { ehDaIA } from './iaIntro'
import { abrirJanelaImagem } from './janelaImagemEstado'
import { BotaoCores } from './PainelCores'
import { OutrosTextos } from './OutrosTextos'
import { Chave, Regua } from './PecasMeio'
import { escrever, vinhetaParada } from './textoNaTela'
import { quadroAgora } from './motionEstado'
import { limitesDur, mostrarVinheta, mudarModelo, mudarVinheta } from './vinhetas'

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

/** Na aba Aberturas: a duração numa barra só, com o número grande. */
export function DuracaoSimples({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const [min, max] = limitesDur(v)
  return (
    <label className="abdur" style={{ '--n': (v.dur - min) / (max - min) } as CSSProperties}>
      <span>Duração</span>
      <output>{segundos(v.dur)}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={0.5}
        value={v.dur}
        aria-valuetext={segundos(v.dur)}
        onChange={(e) => {
          mudarVinheta(lado, { dur: +e.target.value })
          mostrarVinheta(lado)
        }}
      />
    </label>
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
        <input type="text" value={v.modelo.sub} maxLength={90} placeholder={abre ? 'Seu canal' : '@seucanal'} onChange={(e) => muda({ sub: e.target.value })} />
      </label>
      {!v.midia && <OutrosTextos campos={vinhetaParada(v, quadroAgora()).campos} mudar={(c, t) => escrever({ k: 'vinheta', lado }, c, t)} />}
    </>
  )
}

// ---------- logo e fundo ----------
interface PropsImagem {
  lado: LadoVinheta
  k: 'logo' | 'foto'
  nome: string
  d: string
  m?: MidiaVinheta
  /** Numa feita da arte da pessoa, a logo se escolhe e sai por outro caminho. */
  abrir?: () => void
  tirar?: () => void
}
export function Imagem({ lado, k, nome, d, m, abrir, tirar }: PropsImagem) {
  return (
    <span className={'intimg' + (m ? ' tem' : '')}>
      <button
        type="button"
        title={m ? 'Trocar' : k === 'logo' ? 'Pôr o seu logo no modelo' : 'Pôr uma foto atrás do modelo'}
        onClick={(e) => {
          if (abrir) return abrir()
          const r = e.currentTarget.getBoundingClientRect()
          abrirJanelaImagem(lado, k, r.left + r.width / 2, r.top)
        }}
      >
        {m ? <img src={m.url} alt="" /> : <Traco d={d} />}
        <span>{nome}</span>
      </button>
      {m && (
        <button
          type="button"
          className="intx"
          title={'Tirar ' + (k === 'logo' ? 'o logo' : 'o fundo')}
          aria-label={'Tirar ' + (k === 'logo' ? 'o logo' : 'o fundo')}
          onClick={() => {
            if (tirar) return tirar()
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

/** O que dá para ajustar no arquivo: onde o vídeo começa, a aproximação da imagem e o título por cima. soAjustes = os textos dele estão em outro lugar. */
export function DoArquivo({ lado, v, m, dentro, soAjustes }: { lado: LadoVinheta; v: Vinheta; m: MidiaVinheta; dentro: boolean; soAjustes?: boolean }) {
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
          {!soAjustes && (
            <div className="inttextos">
              <Textos lado={lado} v={v} />
            </div>
          )}
          <BotaoCores lado={lado} v={v} />
        </>
      )}
    </div>
  )
}
