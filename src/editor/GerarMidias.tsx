// "Gerar mídias com IA", aberto na coluna do meio no lugar de Minhas mídias: imagens e vídeos curtos para as falas. Em duas
// fases: a IA (Claude) planeja as cenas a partir destas escolhas; você confere, muda ou desmarca; só então o motor escolhido
// gera, e cada mídia entra na linha do tempo e na pasta Geradas com IA. A geração segue com o painel fechado;
// reaberto no meio dela, ele mostra cada mídia se enchendo.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ed2src } from '../core/trechos'
import { trechosAgora, useTrechos } from './agora'
import { AmostraEstilo } from './AmostraEstilo'
import { BotaoIA } from './BotaoIA'
import { BotaoSobreVideo } from './BotaoSobreVideo'
import { Traco } from './ControleVoz'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarPlanoCenas, somar } from './estimativaIA'
import {
  descartarPlano,
  duracaoEfetiva,
  escolherMotor,
  falasParaPlano,
  fecharGerar,
  gerarPlano,
  mudarItemPlano,
  planejarComIA,
  roteiroMantido,
  useGeracaoIA,
  useGerar,
  type ItemGerando,
  type ItemPlano,
} from './geracaoIA'
import { IconeIA } from './IconeIA'
import { motorIA, usdMotor } from './motoresIA'
import { Escolha, Regua } from './PecasMeio'
import { previaAtual } from './previa'
import { SeletorMotorIA } from './SeletorMotorIA'
import './gerarMidias.css'

const IC_IMAGEM = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'
const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'
const IC_QUANTAS = 'M8 4h9.5A2.5 2.5 0 0 1 20 6.5V16M6.5 8H14a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 14 20H6.5A2.5 2.5 0 0 1 4 17.5v-7A2.5 2.5 0 0 1 6.5 8z'
const IC_DUR = 'M12 7.5V12l3 2M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z'
const IC_LAPIS = 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1'
const IC_X = 'M7 7l10 10M17 7L7 17'

const ESTILOS = [
  { id: 'realista', n: 'Realista', nome: 'Foto realista' },
  { id: 'cinematografico', n: 'Cinema', nome: 'Cinematográfico' },
  { id: 'ilustracao', n: 'Ilustração', nome: 'Ilustração' },
  { id: '3d', n: '3D', nome: '3D' },
  { id: 'minimalista', n: 'Minimalista', nome: 'Minimalista' },
  { id: 'aquarela', n: 'Aquarela', nome: 'Aquarela' },
]
const DURS = [3, 4, 5, 6, 8, 10]

const mmss = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
const pctTxt = (p: number) => Math.round(p * 100) + '%'

export function GerarMidias() {
  const { tipo, motores, estilo, duracao, n, sobre } = useGerar()
  const { ocupado, planejando, planPct, plano, tema, gerando, barra, erro } = useGeracaoIA()
  const { items, ranges, edDur } = useTrechos()
  const admin = useEhAdmin()
  const [ajustes, setAjustes] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const motor = motores[tipo]
  const m = motorIA(motor)
  const video = tipo === 'video'
  const livres = useMemo(() => falasParaPlano(), [items, ranges, edDur]) // eslint-disable-line react-hooks/exhaustive-deps
  const marcadas = plano?.filter((it) => it.usar).length ?? 0

  // o Esc fecha o painel: o foco começa nele
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])

  // primeiro só o plano (Claude); com ele conferido, as mídias marcadas
  const custo = useMemo(() => {
    if (!admin || !m || ocupado) return null
    if (plano) return marcadas ? somar({ nome: marcadas + ' × ' + m.nome + (video ? ' (' + duracaoEfetiva({ motor, duracao }) + ' s)' : ''), usd: usdMotor(m, duracao) * marcadas }) : null
    return livres.length
      ? somar({ nome: 'Plano das cenas (Claude)', usd: estimarPlanoCenas(roteiroMantido().length + sobre.length + livres.reduce((a, f) => a + f.texto.length + 10, 0), n) })
      : null
  }, [admin, m, motor, ocupado, plano, marcadas, video, duracao, livres, sobre, n])

  const pct = ocupado ? (barra?.pct ?? 0) : planejando ? planPct : null
  const rotulo = ocupado
    ? 'Gerando com IA… ' + pctTxt(pct ?? 0)
    : planejando
      ? 'Planejando com IA… ' + pctTxt(planPct)
      : plano
        ? 'Gerar ' + marcadas + ' ' + (video ? (marcadas === 1 ? 'vídeo' : 'vídeos') : marcadas === 1 ? 'imagem' : 'imagens')
        : 'Planejar com IA'
  const fazer = () => {
    if (!plano) return void planejarComIA({ n, tipo, estilo, sobre })
    // a geração segue com o painel fechado: o andamento aparece na linha do tempo e na barra do topo
    fecharGerar()
    void gerarPlano({ tipo, motor, estilo, duracao })
  }

  const escolhas = (
    <>
      <div className="getipo">
        <Escolha
          rotulo="O que gerar"
          atual={tipo}
          escolher={(t) => useGerar.setState({ tipo: t })}
          opcoes={[
            { id: 'imagem', n: 'Imagem', ia: true, d: IC_IMAGEM },
            { id: 'video', n: 'Vídeo curto', ia: true, d: IC_VIDEO },
          ]}
        />
        <SeletorMotorIA tipo={tipo} valor={motor} escolher={escolherMotor} rotulo={video ? 'Motor de vídeo' : 'Motor de imagem'} />
      </div>
      <div className="megrade geestilos" role="radiogroup" aria-label="Estilo das mídias">
        {ESTILOS.map((e) => (
          <button key={e.id} type="button" role="radio" aria-checked={e.id === estilo} title={'Estilo: ' + e.nome} onClick={() => useGerar.setState({ estilo: e.id })}>
            <AmostraEstilo id={e.id} />
            <b>{e.n}</b>
          </button>
        ))}
      </div>
      {(video || !plano) && (
        <div className={'mereguas' + (video && !plano ? '' : ' uma')}>
          {!plano && (
            <Regua
              d={IC_QUANTAS}
              nome="Quantas mídias"
              nota={livres.length ? livres.length + (livres.length === 1 ? ' fala sem mídia' : ' falas sem mídia') : 'Todas as falas já têm mídia'}
              txt={'até ' + n}
              v={n}
              min={1}
              max={12}
              disabled={!livres.length}
              title="A IA só escolhe as falas que pedem uma mídia"
              mudar={(v) => useGerar.setState({ n: v })}
            />
          )}
          {video && (
            <Regua
              d={IC_DUR}
              nome="Duração"
              nota={m && duracaoEfetiva({ motor, duracao }) !== duracao ? 'O ' + m.nome + ' faz ' + duracaoEfetiva({ motor, duracao }) + ' s' : 'De cada vídeo'}
              txt={duracao + ' s'}
              v={Math.max(0, DURS.indexOf(duracao))}
              min={0}
              max={DURS.length - 1}
              mudar={(i) => useGerar.setState({ duracao: DURS[i] })}
            />
          )}
        </div>
      )}
    </>
  )

  return (
    <div className="gemid pr-api" ref={ref} tabIndex={-1} onKeyDown={(e) => e.key === 'Escape' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && fecharGerar()}>
      <header>
        <span className="blic" aria-hidden="true">
          <IconeIA />
        </span>
        <div>
          <b>Gerar mídias com IA</b>
          <small>{ocupado ? 'Cada uma entra na linha do tempo ao ficar pronta' : plano ? 'Confira cada cena antes de gerar' : 'Vão para a pasta Geradas com IA'}</small>
        </div>
        <button type="button" className="mefecha" aria-label="Fechar e voltar para Minhas mídias" title="Voltar para Minhas mídias" onClick={fecharGerar}>
          <Traco d={IC_X} />
        </button>
      </header>
      <div className="merol" key={ocupado ? 'gerando' : plano ? 'plano' : 'escolhas'}>
        {ocupado ? (
          <Gerando lista={gerando ?? []} />
        ) : plano ? (
          <>
            <button type="button" className="geresumo" aria-expanded={ajustes} title="Mudar o tipo, o motor e o estilo" onClick={() => setAjustes(!ajustes)}>
              <Traco d={video ? IC_VIDEO : IC_IMAGEM} />
              <span>{[video ? 'Vídeo de ' + duracaoEfetiva({ motor, duracao }) + ' s' : 'Imagem', m?.nome, ESTILOS.find((e) => e.id === estilo)?.n].filter(Boolean).join(' · ')}</span>
              <Traco d={ajustes ? 'M6 14.5l6-6 6 6' : IC_LAPIS} />
            </button>
            {ajustes && <div className="geajustes">{escolhas}</div>}
            {tema && (
              <div className="getema">
                <IconeIA />
                <p>
                  <b>A IA entendeu:</b> {tema}
                </p>
              </div>
            )}
            <div className="gepcab">
              <b>{plano.length === 1 ? '1 cena' : marcadas === plano.length ? plano.length + ' cenas' : marcadas + ' de ' + plano.length + ' cenas'}</b>
              <button type="button" className="vzlink" onClick={descartarPlano}>
                Descartar o plano
              </button>
            </div>
            <ol className="gecenas">
              {plano.map((it) => (
                <Cena key={it.uid} it={it} />
              ))}
            </ol>
          </>
        ) : (
          <div className="geescolhas" inert={planejando}>
            {escolhas}
            <BotaoSobreVideo valor={sobre} mudar={(v) => useGerar.setState({ sobre: v })} />
          </div>
        )}
      </div>
      <footer className="vzacao">
        {erro && !ocupado && !planejando && <p className="vzerro">{erro}</p>}
        <BotaoIA pct={pct} off={plano ? !marcadas : !livres.length} aoClicar={fazer}>
          {rotulo}
        </BotaoIA>
        {/* o custo fica sempre embaixo do botão */}
        <CustoEstimado est={custo} rotulo="Custo estimado" />
      </footer>
    </div>
  )
}

/** Uma cena do plano: a fala, o texto (para editar) e se entra na geração. O tempo leva a agulha até a fala. */
function Cena({ it }: { it: ItemPlano }) {
  return (
    <li className={it.usar ? '' : 'fora'}>
      <button type="button" className="gecheck" role="checkbox" aria-checked={it.usar} aria-label={'Gerar a mídia de ' + mmss(it.ini)} title={it.usar ? 'Tirar da geração' : 'Pôr na geração'} onClick={() => mudarItemPlano(it.uid, { usar: !it.usar })}>
        <Traco d="M6.5 12.5l3.8 3.8 7.2-8.6" />
      </button>
      <button type="button" className="getempo" title="Ir para esta fala no vídeo" onClick={() => previaAtual.p?.irPara(ed2src(trechosAgora().ranges, it.ini + 0.02), true)}>
        {mmss(it.ini)}
      </button>
      <q title={it.fala}>{it.fala}</q>
      <textarea rows={2} maxLength={1500} value={it.cena_pt} disabled={!it.usar} aria-label="O que a mídia vai mostrar" onChange={(e) => mudarItemPlano(it.uid, { cena_pt: e.target.value })} />
    </li>
  )
}

/** As mídias sendo geradas: cada linha se enche de roxo com o andamento e some quando a mídia entra na linha do tempo. */
function Gerando({ lista }: { lista: ItemGerando[] }) {
  return (
    <ol className="gecenas indo">
      {lista.map((g) => (
        <li key={g.uid} className={g.estado}>
          <i className="vzenche" style={{ width: pctTxt(g.pct) }} aria-hidden="true" />
          <b className="getempo">{mmss(g.ini)}</b>
          <span>{g.cena_pt}</span>
          <em>{g.estado === 'fila' ? 'Na fila' : pctTxt(g.pct)}</em>
        </li>
      ))}
    </ol>
  )
}
