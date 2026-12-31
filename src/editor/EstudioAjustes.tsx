// Os controles do estúdio, à direita: os do texto, da forma ou da imagem que está escolhida e, sem nada escolhido, os do motion inteiro. As amostras são a
// própria letra (ou a própria forma) dela com cada efeito.
import { useEffect, useRef, useState } from 'react'
import { SONS_DIR, ENFASES_DIR } from '../core/direcaoKit'
import type { EnfaseKit } from '../core/kits'
import { escolhidas } from '../core/estudio'
import { ehTexto, PX_LIVRE, type CamadaForma, type CamadaImagem, type CamadaLivre, type CamadaTexto, type DesenhoLivre, type FundoTexto } from '../core/motionLivre'
import { ACCEPT_MIDIAS } from '../media/converter'
import { Traco } from './ControleVoz'
import {
  avisar, girarEscolhidas, irParaInstante, mostrarEntrada, mudarCamadas, mudarDesenho, mudarFormas, mudarImagens, mudarTextos, mudarTodas, tocarEstudio, useEstudio,
} from './estudioEstado'
import { ACABAMENTOS, Amostras, COM_EFEITO, CoresEst, DEPOIS, DesenhoForma, ENTRADAS_DA_FORMA, ENTRADAS_TEXTO, FORMAS, IC, miudo, nomeDaCamada, palavra, SAIDAS, type CorEst } from './EstudioPecas'
import { imagemPequena, paletaDaqui } from './partidas'
import { Chave, Escolha, Regua } from './PecasMeio'
import { SeletorFonte, SeletorPeso } from './MotionTexto'
import './escolhasEdicao.css'

type Aba = 'texto' | 'estilo' | 'anima'
const MAX_LETRAS = 300
const pct = (v: number) => Math.round(v * 100) + '%'
const seg = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' s'

export function Ajustes() {
  const d = useEstudio((s) => s.d)!
  const sel = useEstudio((s) => s.sel)
  const escrever = useEstudio((s) => s.escrever)
  const [aba, setAba] = useState<Aba>('texto')
  // (pedir para escrever leva ao campo do texto)
  const [pedido, setPedido] = useState(escrever)
  if (pedido !== escrever) {
    setPedido(escrever)
    setAba('texto')
  }
  const cs = escolhidas(d, sel)
  if (!cs.length) return <DoMotion d={d} />
  const textos = cs.filter(ehTexto)
  const soTexto = textos.length === cs.length
  const c = soTexto ? textos[textos.length - 1] : cs[cs.length - 1]
  const mesmoTipo = cs.every((x) => x.tipo === c.tipo)
  const abas = [...(soTexto ? [{ id: 'texto' as const, n: 'Texto' }] : []), { id: 'estilo' as const, n: soTexto ? 'Estilo' : 'Aparência' }, { id: 'anima' as const, n: 'Movimento' }]
  const atual = abas.some((a) => a.id === aba) ? aba : 'estilo'
  return (
    <section className="estajustes" aria-label="Controles">
      <h3>{cs.length > 1 ? cs.length + ' escolhidas' : nomeDaCamada(c)}</h3>
      <Escolha rotulo="Controles" opcoes={abas} atual={atual} escolher={setAba} />
      <div className="estrol" key={atual}>
        {atual === 'texto' && ehTexto(c) && <OTexto c={c} varias={cs.length > 1} />}
        {atual === 'estilo' && (
          <>
            {mesmoTipo && c.tipo === 'texto' && <EstiloTexto c={c} />}
            {mesmoTipo && c.tipo === 'forma' && <EstiloForma c={c} />}
            {mesmoTipo && c.tipo === 'imagem' && <EstiloImagem c={c} uma={cs.length === 1} />}
            <DeTodas c={c} />
          </>
        )}
        {atual === 'anima' && <Movimento c={c} mesmoTipo={mesmoTipo} dur={d.dur} />}
      </div>
    </section>
  )
}

// ---------- o texto ----------
/** Põe ou tira o destaque (*assim*) do que está marcado no campo ou da palavra em que o cursor está. */
function destacar(s: string, a: number, b: number): { s: string; a: number; b: number } {
  const ehLetra = (c: string | undefined) => !!c && !/[\s*]/.test(c)
  if (a === b) {
    while (ehLetra(s[a - 1])) a--
    while (ehLetra(s[b])) b++
  }
  while (a < b && /\s/.test(s[a])) a++
  while (b > a && /\s/.test(s[b - 1])) b--
  if (a === b) return { s, a, b }
  // já está destacado: os asteriscos em volta saem
  const antes = s.slice(0, a).split('*').length - 1
  const dentro = s.slice(a, b).includes('*')
  if (antes % 2 === 1 || dentro) {
    const i = antes % 2 === 1 ? s.lastIndexOf('*', a - 1) : s.indexOf('*', a)
    const f = s.indexOf('*', i + 1)
    const n = s.slice(0, i) + s.slice(i + 1, f < 0 ? undefined : f) + (f < 0 ? '' : s.slice(f + 1))
    return { s: n, a: Math.max(0, a - (i < a ? 1 : 0)), b: Math.max(0, b - (i < b ? 1 : 0) - (f >= 0 && f < b ? 1 : 0)) }
  }
  return { s: s.slice(0, a) + '*' + s.slice(a, b) + '*' + s.slice(b), a: a + 1, b: b + 1 }
}
const ALINHA = [['esq', 'À esquerda', IC.txEsq], ['centro', 'No centro', IC.txCentro], ['dir', 'À direita', IC.txDir]] as const
function OTexto({ c, varias }: { c: CamadaTexto; varias: boolean }) {
  const campo = useRef<HTMLTextAreaElement>(null)
  const escrever = useEstudio((s) => s.escrever)
  useEffect(() => {
    if (!escrever) return
    campo.current?.focus()
    campo.current?.select()
  }, [escrever])
  const marcar = () => {
    const el = campo.current
    if (!el) return
    const n = destacar(c.s, el.selectionStart, el.selectionEnd)
    mudarTextos({ s: n.s })
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(n.a, n.b)
    })
  }
  return (
    <>
      {!varias && (
        <div className="estescreve">
          <label className="mecampo">
            <span>O que está escrito</span>
            <textarea ref={campo} rows={2} maxLength={MAX_LETRAS} value={c.s} placeholder="Escreva aqui" onChange={(e) => mudarTextos({ s: e.target.value }, 's')} />
          </label>
          <button type="button" className="mebt" title="Marque uma palavra no campo e clique: ela ganha a cor do destaque" onMouseDown={(e) => e.preventDefault()} onClick={marcar}>
            <Traco d={IC.marcador} />
            Destacar a palavra
          </button>
        </div>
      )}
      <div className="meduo">
        <SeletorFonte atual={c.fonte} escolher={(fonte) => mudarTextos({ fonte })} />
        <button type="button" className="meaa" aria-pressed={c.caixa} title="Tudo em maiúsculas" onClick={() => mudarTextos({ caixa: !c.caixa })}>
          AA
        </button>
      </div>
      <div className="meduo">
        <div>
          <SeletorPeso fonte={c.fonte} atual={c.peso} escolher={(w) => mudarTextos({ peso: w ?? 700 })} />
        </div>
        <div className="estgrupo" role="radiogroup" aria-label="Alinhamento">
          {ALINHA.map(([id, n, ic]) => (
            <button key={id} type="button" role="radio" aria-checked={c.alinha === id} aria-label={n} title={n} onClick={() => mudarTextos({ alinha: id })}>
              <Traco d={ic} />
            </button>
          ))}
        </div>
      </div>
      {/* (de 14 a 520 px: a régua anda na mesma proporção no começo e no fim) */}
      <Regua d={IC.tamanho} nome="Tamanho" txt={Math.round(c.px) + ' px'} v={Math.round(Math.log(c.px) * 100)} min={Math.round(Math.log(PX_LIVRE.min) * 100)} max={Math.round(Math.log(PX_LIVRE.max) * 100)} step={1} mudar={(v) => maior(Math.exp(v / 100))} />
      <Regua d={IC.letras} nome="Entre as letras" txt={Math.round(c.esp * 100) + ''} v={Math.round(c.esp * 100)} min={-10} max={60} step={1} mudar={(v) => mudarTextos({ esp: v / 100 }, 'esp')} />
      <Regua d={IC.linhas} nome="Entre as linhas" txt={c.lh.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} v={Math.round(c.lh * 100)} min={70} max={220} step={2} mudar={(v) => mudarTextos({ lh: v / 100 }, 'lh')} />
      {c.fixa && (
        <button type="button" className="vzlink estsolta" title="As linhas voltam a quebrar só onde o texto pede" onClick={() => mudarTextos({ fixa: undefined })}>
          Soltar a largura das linhas
        </button>
      )}
    </>
  )
}
/** Um tamanho novo para os textos: com a largura escolhida por ela, as linhas quebram nos mesmos lugares. */
const maior = (px: number) =>
  mudarCamadas((c) => {
    if (!ehTexto(c)) return c
    const n = Math.max(PX_LIVRE.min, Math.min(PX_LIVRE.max, Math.round(px)))
    return n === c.px ? c : { ...c, px: n, ...(c.fixa && { w: (c.w * n) / c.px }) }
  }, 'px')

const JEITOS: { id: FundoTexto['jeito']; n: string }[] = [{ id: 'caixa', n: 'Uma caixa' }, { id: 'linhas', n: 'Uma tira por linha' }]
const ENFASES = ENFASES_DIR.map((x) => [x.id, x.n] as const)
function EstiloTexto({ c }: { c: CamadaTexto }) {
  const p = paletaDaqui()
  const f = c.fundo
  const fundo = (x: Partial<FundoTexto>, chave = '') => mudarCamadas((t) => (ehTexto(t) ? { ...t, fundo: { ...(t.fundo ?? { cor: p.escuro, raio: Math.round(t.px * 0.22), folga: Math.round(t.px * 0.34), jeito: 'caixa' }), ...x } } : t), chave)
  const temMarca = c.s.includes('*')
  const cores: CorEst[] = [
    { k: 'cor', n: 'Letra', c: c.cor, mudar: (cor) => mudarTextos({ cor }, 'cor') },
    { k: 'realce', n: 'Destaque', c: c.realce, mudar: (realce) => mudarTextos({ realce }, 'realce') },
    ...(COM_EFEITO.has(c.estilo) ? [{ k: 'efeito', n: 'Efeito', c: c.efeito, mudar: (efeito: string) => mudarTextos({ efeito }, 'efeito') }] : []),
    { k: 'fundo', n: 'Fundo', c: f?.cor ?? null, nova: p.escuro === c.cor ? p.a : p.escuro, mudar: (cor) => fundo({ cor }, 'fcor'), tirar: () => mudarTextos({ fundo: undefined }) },
  ]
  const letra = [c.fonte, c.peso, c.cor, c.realce, c.efeito, c.caixa].join()
  return (
    <>
      <CoresEst cores={cores} />
      {f && (
        <>
          <Escolha rotulo="Fundo" opcoes={JEITOS} atual={f.jeito} escolher={(jeito) => fundo({ jeito })} />
          <div className="estdois">
            <Regua d={IC.cantos} nome="Cantos" txt={Math.round(f.raio) + ''} v={Math.min(120, Math.round(f.raio))} min={0} max={120} step={1} mudar={(raio) => fundo({ raio }, 'fraio')} />
            <Regua d={IC.folga} nome="Folga" txt={Math.round(f.folga) + ''} v={Math.min(140, Math.round(f.folga))} min={0} max={140} step={1} mudar={(folga) => fundo({ folga }, 'ffolga')} />
          </div>
        </>
      )}
      <h4>Acabamento</h4>
      <Amostras rotulo="Acabamento" opcoes={ACABAMENTOS} atual={c.estilo} chave={letra} faz={(estilo) => palavra(c, 'Aa', { estilo })} escolher={(estilo) => mudarTextos({ estilo })} />
      <h4>
        Destaque das palavras
        {!temMarca && <small>marque uma em “Texto”</small>}
      </h4>
      <Amostras<EnfaseKit> rotulo="Destaque das palavras" opcoes={ENFASES} atual={c.enf} chave={letra} faz={(enf) => palavra(c, '*Aa*', { enf })} escolher={(enf) => mudarTextos({ enf })} />
    </>
  )
}

// ---------- a forma e a imagem ----------
function EstiloForma({ c }: { c: CamadaForma }) {
  const p = paletaDaqui()
  const linha = c.qual === 'linha'
  const semCantos = ['elipse', 'linha', 'fita', 'pincel', 'rasgo'].includes(c.qual)
  const cores: CorEst[] = [
    // (sem a cor, ela fica só com o contorno)
    { k: 'cor', n: 'Cor', c: c.cor, nova: p.a, mudar: (cor) => mudarFormas({ cor }, 'cor'), ...(!linha && c.qual !== 'pincel' && { tirar: () => mudarFormas({ cor: null, cor2: undefined, contorno: c.contorno ?? c.cor ?? p.a, traco: c.traco ?? 10 }) }) },
    ...(c.cor ? [{ k: 'cor2', n: 'Degradê', c: c.cor2 ?? null, nova: c.cor === p.b ? p.a : p.b, mudar: (cor2: string) => mudarFormas({ cor2 }, 'cor2'), tirar: () => mudarFormas({ cor2: undefined }) }] : []),
    ...(linha || c.qual === 'pincel'
      ? []
      : [{ k: 'contorno', n: 'Contorno', c: c.contorno ?? null, nova: '#ffffff', mudar: (contorno: string) => mudarFormas({ contorno, traco: c.traco ?? 10 }, 'contorno'), ...(c.cor && { tirar: () => mudarFormas({ contorno: undefined, traco: undefined }) }) }]),
  ]
  return (
    <>
      <div className="estformas pequenas" role="radiogroup" aria-label="Forma">
        {FORMAS.map(([q, n]) => (
          <button key={q} type="button" role="radio" aria-checked={c.qual === q} aria-label={n} title={n} onClick={() => mudarFormas({ qual: q, ...(q === 'linha' && c.h > 40 && { h: 12 }), ...(c.qual === 'linha' && q !== 'linha' && c.h < 40 && { h: Math.round(c.w * 0.5) }) })}>
            <DesenhoForma qual={q} w={72} h={48} />
          </button>
        ))}
      </div>
      <CoresEst cores={cores} />
      {linha && <Regua d={IC.traco} nome="Espessura" txt={Math.round(c.h) + ' px'} v={Math.round(c.h)} min={2} max={80} step={1} mudar={(h) => mudarFormas({ h }, 'h')} />}
      {c.contorno && !linha && <Regua d={IC.traco} nome="Contorno" txt={Math.round(c.traco ?? 0) + ' px'} v={Math.round(c.traco ?? 0)} min={1} max={80} step={1} mudar={(traco) => mudarFormas({ traco }, 'traco')} />}
      {!semCantos && <Regua d={IC.cantos} nome="Cantos" txt={Math.round(c.raio ?? 0) + ''} v={Math.min(200, Math.round(c.raio ?? 0))} min={0} max={200} step={1} mudar={(raio) => mudarFormas({ raio: raio || undefined }, 'raio')} />}
    </>
  )
}
function EstiloImagem({ c, uma }: { c: CamadaImagem; uma: boolean }) {
  const arquivo = useRef<HTMLInputElement>(null)
  const trocar = async (f?: File) => {
    if (!f) return
    try {
      const { img, w, h } = await imagemPequena(f)
      // (a nova ocupa o mesmo espaço, na proporção dela)
      const k = Math.sqrt((c.w * c.h) / (w * h))
      mudarImagens({ img, x: c.x + (c.w - w * k) / 2, y: c.y + (c.h - h * k) / 2, w: w * k, h: h * k })
    } catch (e) {
      avisar((e as Error).message || 'Não deu para ler esta imagem.', true)
    }
  }
  return (
    <>
      {uma && (
        <>
          <button type="button" className="estimagem" onClick={() => arquivo.current?.click()}>
            <i>
              <img src={c.img} alt="" draggable={false} />
            </i>
            <span>Trocar a imagem</span>
          </button>
          <input
            ref={arquivo}
            type="file"
            accept={ACCEPT_MIDIAS}
            hidden
            onChange={(e) => {
              void trocar(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </>
      )}
      <Regua d={IC.cantos} nome="Cantos" txt={Math.round(c.raio ?? 0) + ''} v={Math.min(400, Math.round(c.raio ?? 0))} min={0} max={400} step={2} mudar={(raio) => mudarImagens({ raio: raio || undefined }, 'raio')} />
    </>
  )
}
/** O que vale para qualquer camada. */
function DeTodas({ c }: { c: CamadaLivre }) {
  const giro = c.giro ?? 0
  return (
    <>
      <div className="estdois opaco">
        <Regua d={IC.opaco} nome="Opacidade" txt={pct(c.opaco ?? 1)} v={Math.round((c.opaco ?? 1) * 100)} min={5} max={100} step={1} mudar={(v) => mudarTodas({ opaco: v >= 100 ? undefined : v / 100 }, 'opaco')} />
        <Regua d={IC.giro} nome="Giro" txt={giro + '°'} v={giro} min={-180} max={180} step={1} mudar={(v) => girarEscolhidas(v, 'giro')} />
      </div>
      <Chave on={!!c.sombra} rotulo="Sombra" mudar={(on) => mudarTodas({ sombra: on || undefined })}>
        Sombra
      </Chave>
    </>
  )
}

// ---------- o movimento ----------
function Movimento({ c, mesmoTipo, dur }: { c: CamadaLivre; mesmoTipo: boolean; dur: number }) {
  const ate = Math.round((dur - 0.5) * 100)
  return (
    <>
      <h4>Como entra</h4>
      {!mesmoTipo && c.tipo === 'texto' ? null : c.tipo === 'texto' ? (
        <Amostras
          rotulo="Como entra"
          opcoes={ENTRADAS_TEXTO}
          atual={c.ent}
          chave={[c.fonte, c.peso, c.cor, c.efeito, c.estilo].join()}
          faz={(ent) => palavra(c, 'Texto', { ent, estilo: c.estilo })}
          anda
          escolher={(ent) => {
            mudarTextos({ ent })
            mostrarEntrada()
          }}
        />
      ) : (
        <Amostras
          rotulo="Como entra"
          opcoes={ENTRADAS_DA_FORMA}
          atual={c.ent}
          chave={c.tipo === 'forma' ? [c.qual, c.cor, c.cor2, c.contorno, c.traco, Math.round((c.w / c.h) * 20)].join() : c.img.length + c.img.slice(-40)}
          faz={(ent) => miudo(c, ent)}
          anda
          escolher={(ent) => {
            mudarCamadas((x) => (x.tipo === 'texto' ? x : { ...x, ent }))
            mostrarEntrada()
          }}
        />
      )}
      <Regua d={IC.hora} nome="Entra em" txt={seg(c.quando)} v={Math.round(c.quando * 100)} min={0} max={ate} step={5} mudar={(v) => mudarTodas({ quando: v / 100 }, 'quando')} />
      <h4>Depois de entrar</h4>
      <Escolha
        rotulo="Depois de entrar"
        opcoes={DEPOIS as { id: string; n: string; peso: number }[]}
        atual={c.vivo ?? 'nada'}
        escolher={(v) => {
          mudarTodas({ vivo: v === 'nada' ? undefined : (v as NonNullable<CamadaLivre['vivo']>) })
          if (v !== 'nada') mostrarEntrada(2.4)
        }}
      />
    </>
  )
}

// ---------- o motion inteiro ----------
function DoMotion({ d }: { d: DesenhoLivre }) {
  const verSaida = () => {
    if (!d.camadas.length) return
    irParaInstante(Math.max(0, d.dur - 1.2))
    tocarEstudio()
  }
  return (
    <section className="estajustes" aria-label="Controles do motion">
      <h3>O motion inteiro</h3>
      <div className="estrol">
        <h4>Como sai</h4>
        <div className="estchips" role="radiogroup" aria-label="Como sai">
          {SAIDAS.map(([id, n]) => (
            <button
              key={id}
              type="button"
              className="espil"
              role="radio"
              aria-checked={d.saida === id}
              onClick={() => {
                mudarDesenho({ saida: id })
                verSaida()
              }}
            >
              {n}
            </button>
          ))}
        </div>
        <h4>Sons</h4>
        <div className="estchips" role="radiogroup" aria-label="Sons">
          {SONS_DIR.map(({ id, n }) => (
            <button
              key={id}
              type="button"
              className="espil"
              role="radio"
              aria-checked={d.som === id}
              onClick={() => {
                mudarDesenho({ som: id })
                if (d.camadas.length) tocarEstudio()
              }}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="estnota">Clique num elemento do quadro para mudar o texto, as cores e o movimento dele.</p>
      </div>
    </section>
  )
}
