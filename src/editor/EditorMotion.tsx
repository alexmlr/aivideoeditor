// O editor de um motion, na coluna do meio: o tipo e o template (trocados pelas miniaturas deles), os textos, a letra, a posição, a
// entrada (junto com a fala ou de uma vez), a duração, o som, ±0,5 s, Ver e Remover. "Concluir" volta para a aba.
import { useMemo, useState } from 'react'
import { ehTroca, MO_TPL, moFmt, moSugeridos, type Campos, type Motion, type TplId } from '../core/motion'
import { acompanha } from '../core/motionFala'
import { textoPrincipal } from '../core/motionLivre'
import { src2ed } from '../core/trechos'
import { sairDoControle } from './abaMeio'
import { useTrechos } from './agora'
import { CamposMotion } from './CamposMotion'
import { Traco } from './ControleVoz'
import { Segundos, TiposMotion } from './EscolherMotion'
import { abrirEstudio } from './estudioEstado'
import { IC } from './EstudioPecas'
import { IC_GALERIA, verTemplates } from './GaleriaTemplates'
import { IC_ESTRELA } from './iconesEdicao'
import { resolverKit, useKits } from './kits'
import { CapaKit, MiniTipo, useKitPronto } from './MiniMotion'
import { desenhoDe } from './motionDesenho'
import { fichaLivre } from './motionLivre'
import { TextoMotion } from './MotionTexto'
import { Escolha } from './PecasMeio'
import {
  camposNoTipo, comTempo, deslocarMotion, ehPadrao, kitDoMotion, modeloDele, mostrarMotion, mudarMotion, quadroAgora, removerMotion, restaurarVisual, salvarComoPadrao, temAjustes, temLetraDela,
  trocarKit, trocarTemplate, useMotion, verEntrada, vestirTodos,
} from './motionEstado'
import { situar } from './motionSituado'
import { IC_DESFAZ, OutrosTextos } from './OutrosTextos'
import { useEditor } from './store'
import { escrever, textosParados } from './textoNaTela'

const parar = (e: React.SyntheticEvent) => e.stopPropagation()

const IC_MOTION = 'M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16M4.5 4h5A1.5 1.5 0 0 1 11 5.5v2A1.5 1.5 0 0 1 9.5 9h-5A1.5 1.5 0 0 1 3 7.5v-2A1.5 1.5 0 0 1 4.5 4zM14 20h6'
const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_VER = 'M7.5 5.5v13l11-6.5z'
const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const IC_SOM = 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11'
const IC_MUDO = 'M4 10v4h3l5 4V6l-5 4zM16 9.5l5 5M21 9.5l-5 5'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'

/** Trocar o tipo: os mesmos cartões de quando o motion é criado, com os textos dele. */
function TrocarTipo({ m, voltar }: { m: Motion; voltar: () => void }) {
  const kit = resolverKit(kitDoMotion(m))
  const [antes] = useState(m)
  // (um feito do zero continua na lista: cada tipo que a pessoa experimenta parte dele, e o desenho não se perde)
  const feito = antes.tpl === 'lv' ? antes : null
  const de = feito ?? m
  // (os textos de cada tipo só são montados de novo quando o motion muda)
  const campos = useMemo(() => {
    const feitos = new Map<TplId, Campos>()
    return (t: TplId) => {
      const c = feitos.get(t) ?? camposNoTipo(de, t)
      feitos.set(t, c)
      return c
    }
  }, [de])
  const texto = de.de || (feito ? textoPrincipal(feito) : Object.entries(m.campos).filter(([k]) => k !== 'pos' && !ehTroca(k)).map(([, v]) => v).join(' '))
  return (
    <div className="medit" onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      <header>
        <button type="button" className="mekvolta" aria-label="Voltar" title="Voltar ao motion" onClick={voltar}>
          <Traco d={IC_VOLTA} />
        </button>
        <div>
          <b>Trocar tipo</b>
        </div>
        <button type="button" className="mebt cheio" onClick={voltar}>
          <Traco d={IC_CERTO} />
          Usar este
        </button>
      </header>
      <TiposMotion
        sugeridos={moSugeridos({ texto, ix: texto.split(/\s+/).filter(Boolean).map((_, i) => i) })}
        atual={m.tpl}
        campos={campos}
        kit={kit}
        dela={feito ? fichaLivre(desenhoDe(feito)) : kit.livre && kit}
        escolher={(t) => {
          if (feito) mudarMotion(m.id, { kit: undefined, lugar: undefined, chave: undefined, ...feito })
          if (t !== feito?.tpl) trocarTemplate(m.id, t)
          mostrarMotion(m.id)
        }}
        criar={voltar}
      />
    </div>
  )
}

/** Como os textos entram: cada palavra quando é dita ou tudo junto. */
function Entrada({ m }: { m: Motion }) {
  const tr = useTrechos()
  const naFala = m.naFala !== false
  return (
    <div className="melin">
      <span>Entrada</span>
      <Escolha
        rotulo="Como os textos entram"
        atual={naFala ? 'fala' : 'junto'}
        escolher={(v) => {
          mudarMotion(m.id, { naFala: v === 'fala' ? undefined : false })
          if (v === 'junto') mostrarMotion(m.id)
        }}
        opcoes={[
          { id: 'fala', n: 'Com a fala', dica: 'Cada palavra e cada item entra na hora em que é dito' },
          { id: 'junto', n: 'De uma vez', dica: 'Tudo entra junto, no começo do motion' },
        ]}
      />
      {naFala && !situar(m, tr).dito && <small>Estes textos não são ditos aqui: entram juntos.</small>}
    </div>
  )
}

/** A cara deste motion (a letra, as cores, o lugar e o tamanho) vira a dos próximos e, se a pessoa quiser, a dos que já estão no vídeo. */
function ComoPadrao({ m }: { m: Motion }) {
  useKits((s) => s.atual)
  const kit = kitDoMotion(m)
  const outros = useEditor((s) => s.motions.reduce((n, x) => n + (x.id !== m.id && !x.livre && (kitDoMotion(x) !== kit || temLetraDela(x) || x.tx?.marca) ? 1 : 0), 0))
  if (!ehPadrao(m))
    return (
      <button type="button" className="mebt mepadrao" title="Os próximos motions já saem com esta letra, estas cores e este lugar. Fica em Meus templates." onClick={() => salvarComoPadrao(m.id)}>
        <Traco d={IC_ESTRELA} />
        Salvar como padrão dos próximos
      </button>
    )
  return (
    <div className="mepadrao on">
      <Traco d={IC_ESTRELA} />
      <span>Este é o padrão dos próximos motions</span>
      {outros > 0 && (
        <button type="button" className="vzlink" title="Todos os motions do vídeo com esta letra e estas cores" onClick={() => vestirTodos(kit)}>
          {outros === 1 ? 'Usar também no outro' : 'Usar nos outros ' + outros}
        </button>
      )}
    </div>
  )
}

export function EditorMotion({ m }: { m: Motion }) {
  const { ranges, edDur } = useTrechos()
  const T = MO_TPL[m.tpl]
  const campo = (k: string, v: string) => mudarMotion(m.id, (x) => ({ campos: { ...x.campos, [k]: v } }))
  useKits() // (um ajuste no template muda as miniaturas)
  const kit = resolverKit(kitDoMotion(m))
  /** O desenho dele, se a pessoa o fez do zero. */
  const dele = m.tpl === 'lv' ? desenhoDe(m) : null
  /** Feito do zero e ainda não guardado: não é de template nenhum. */
  const solto = !!m.livre && !modeloDele(m)
  const cara = dele ? fichaLivre(dele) : kit
  const pronto = useKitPronto(cara)
  const [tipos, setTipos] = useState(false)
  /** Quanto ele precisa ficar para tudo ser dito e lido. */
  const ate = comTempo(m).dur
  if (tipos) return <TrocarTipo m={m} voltar={() => setTipos(false)} />
  const visual = (id: string) => {
    trocarKit(m.id, id)
    mostrarMotion(m.id)
  }
  return (
    <div className="medit" onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      <header>
        <span className="blic">
          <Traco d={IC_MOTION} />
        </span>
        <div>
          <b>Editar motion</b>
          <small title="No tempo do vídeo editado">entra em {moFmt(src2ed(ranges, edDur, m.srcT))} s</small>
        </div>
        <button
          type="button"
          className="mebt mereset"
          disabled={!temAjustes(m)}
          title={temAjustes(m) ? 'Volta à letra, às cores, ao lugar e às palavras do template. O que você escreveu fica.' : 'Este motion já está como no template'}
          onClick={() => {
            restaurarVisual(m.id)
            mostrarMotion(m.id)
          }}
        >
          <Traco d={IC_DESFAZ} />
          Resetar
        </button>
        <button
          type="button"
          className="mebt cheio"
          onClick={() => {
            useMotion.setState({ sel: null })
            sairDoControle()
          }}
        >
          <Traco d={IC_CERTO} />
          Concluir
        </button>
      </header>
      <div className="merol">
        <div className="crdois">
          <button type="button" title="Trocar o tipo" onClick={() => setTipos(true)}>
            <MiniTipo kit={cara} tpl={m.tpl} pronto={pronto} campos={m.campos} alto={200} />
            <span>
              <small>Tipo</small>
              <b>{T.n}</b>
            </span>
          </button>
          <button type="button" title={solto ? 'Passar este texto para um template' : 'Trocar o template'} onClick={() => verTemplates({ atual: solto ? '' : kit.id, escolher: visual })}>
            {solto ? (
              <i className="crsem" aria-hidden="true">
                <Traco d={IC_GALERIA} />
              </i>
            ) : (
              <CapaKit kit={kit} parada />
            )}
            <span>
              <small>Template</small>
              <b>{solto ? 'Escolher um' : kit.n}</b>
            </span>
          </button>
        </div>
        {dele && (
          <button type="button" className="vzgrad local meest" title="Os textos, as formas, as imagens, as cores e o movimento de cada parte" onClick={() => void abrirEstudio({ k: 'motion', id: m.id })}>
            <Traco d={IC.estudio} />
            <span>Editar no estúdio</span>
          </button>
        )}
        <CamposMotion tpl={m.tpl} campos={m.campos} mudar={campo} />
        <OutrosTextos campos={textosParados(m, quadroAgora()).campos} mudar={(c, v) => escrever({ k: 'motion', id: m.id }, c, v)} />
        <TextoMotion m={m} />
        <ComoPadrao m={m} />
        {acompanha(m.tpl) && <Entrada m={m} />}
        <div className="melin">
          <span>Duração</span>
          <div className="meduo">
            <Segundos valor={m.dur} padrao={dele?.dur ?? T.dur} dica="Quanto o motion fica na tela" mudar={(v) => mudarMotion(m.id, { dur: v ?? comTempo({ ...m, dur: dele?.dur ?? T.dur }).dur })} />
            <button type="button" className="mesom" aria-pressed={m.som !== false} aria-label="Efeito sonoro deste motion" title={m.som !== false ? 'Com efeito sonoro. Clique para tirar' : 'Sem efeito sonoro. Clique para pôr'} onClick={() => mudarMotion(m.id, { som: m.som === false ? undefined : false })}>
              <Traco d={m.som !== false ? IC_SOM : IC_MUDO} />
              <span>Som</span>
            </button>
          </div>
          {ate > m.dur + 0.3 && (
            <button type="button" className="vzlink" title="Ele sai antes de tudo ser dito e lido" onClick={() => mudarMotion(m.id, { dur: ate })}>
              Ficar até o fim da fala ({moFmt(ate)} s)
            </button>
          )}
        </div>
        {T.pos && (
          <div className="melin">
            <span>{m.tpl === 'co' ? 'Texto' : 'Lado'}</span>
            <Escolha
              rotulo={m.tpl === 'co' ? 'Texto do lado' : 'Posição'}
              atual={m.campos.pos === 'dir' ? 'dir' : 'esq'}
              escolher={(v) => campo('pos', v)}
              opcoes={[
                { id: 'esq', n: 'À esquerda' },
                { id: 'dir', n: 'À direita' },
              ]}
            />
          </div>
        )}
      </div>
      <footer>
        <button type="button" className="mebt" title="Entra 0,5 s antes" onClick={() => deslocarMotion(m.id, -0.5)}>
          <Traco d="M14.5 6L8.5 12l6 6" />
          0,5 s
        </button>
        <button type="button" className="mebt" title="Entra 0,5 s depois" onClick={() => deslocarMotion(m.id, 0.5)}>
          0,5 s
          <Traco d="M9.5 6l6 6-6 6" />
        </button>
        <button
          type="button"
          className="mebt"
          title="Ver no preview"
          onClick={() => {
            useMotion.setState({ prevTpl: null })
            verEntrada(m.srcT)
          }}
        >
          <Traco d={IC_VER} />
          Ver
        </button>
        <button type="button" className="mebt tira" title="Remover o motion" aria-label="Remover o motion" onClick={() => removerMotion(m.id)}>
          <Traco d={IC_LIXO} />
        </button>
      </footer>
    </div>
  )
}
