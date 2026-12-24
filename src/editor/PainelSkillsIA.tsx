// Painel das funções de IA de uma etapa (abrirPainelIA): janela grande no centro, com o resto da tela desfocado. À
// esquerda, as skills daquela etapa; à direita, as opções da escolhida; embaixo, o custo e o botão de executar.
// Ligadas: "Motion graphics" e "Gerar com IA" (geracaoIA.ts, Higgsfield com o motor escolhido). As outras têm as
// opções e o "em breve". A inserção das suas mídias com IA fica na barra de Minhas mídias (BarraPool).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { useTrechos } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarMotion, estimarPlanoCenas, somar, type Estimativa } from './estimativaIA'
import { descartarPlano, duracaoEfetiva, falasParaPlano, formatoDoVideo, roteiroMantido, gerarPlano, mudarItemPlano, planejarComIA, useGeracaoIA, type ItemPlano } from './geracaoIA'
import { guardarMotor, motorGuardado, motorHF, usdMotor } from './higgsfield'
import { SeletorMotorHF } from './SeletorMotorHF'
import { BotaoSobreVideo } from './BotaoSobreVideo'
import { IconeIA } from './IconeIA'
import { MO_EST, type EstiloId } from './motionDesenho'
import { alternarSom, definirEstilo, gerarComIA, useMotion } from './motionEstado'
import { useEditor } from './store'
import { fecharPainelIA, GRUPOS, mudarOpcao, SKILLS, skillPorId, useSkills, valorOpcao, type IdSkill, type Opcao, type Skill } from './skillsIA'
import './skillsIA.css'

/** Texto do botão de executar de cada skill. */
const ACAO: Record<IdSkill, string> = {
  motion: 'Gerar os motions',
  gerar: 'Gerar mídias',
  trilha: 'Escolher a trilha',
  sfx: 'Colocar os efeitos',
  zoom: 'Aplicar os zooms',
  legendas: 'Criar as legendas',
  numeros: 'Criar os destaques',
  reels: 'Criar os cortes',
  titulos: 'Escrever os textos',
  traducao: 'Traduzir',
}

/** embutido: dentro da coluna do meio (Mídias com IA), sem a janela por cima da tela. */
export function PainelSkillsIA({ embutido = false }: { embutido?: boolean }) {
  const atual = useSkills((s) => s.atual)
  const aberto = useSkills((s) => s.aberto)
  useSkills((s) => s.valores)
  const ids = aberto?.ids ?? SKILLS.map((s) => s.id)
  const gerarOcupado = useGeracaoIA((s) => s.ocupado)
  const planejando = useGeracaoIA((s) => s.planejando)
  const planPct = useGeracaoIA((s) => s.planPct)
  const gerarPct = useGeracaoIA((s) => s.barra?.pct ?? 0)
  const gerarErro = useGeracaoIA((s) => s.erro)
  const skill = skillPorId(atual)
  const admin = useEhAdmin()
  const ref = useRef<HTMLDialogElement>(null)
  const [aviso, setAviso] = useState<IdSkill | null>(null)

  useLayoutEffect(() => {
    if (embutido) return
    const d = ref.current
    if (d && !d.open) d.showModal()
    d?.querySelector<HTMLElement>('.iajan')?.focus()
  }, [embutido])

  const mo = useMotionIA(admin && atual === 'motion')
  const ge = useOpGerar(admin && atual === 'gerar')
  const custo = atual === 'motion' ? mo.custo : atual === 'gerar' ? ge.custo : null

  const executar = () => {
    if (skill.id === 'motion') {
      // os motions são criados com o painel fechado: o andamento aparece embaixo do botão
      fecharPainelIA()
      void gerarComIA()
    } else if (skill.id === 'gerar') {
      const o = { tipo: ge.tipo, motor: ge.motor, estilo: ge.estilo, duracao: ge.duracao }
      // sem plano: a IA planeja com o painel aberto, para o usuário revisar antes de gerar
      if (!ge.plano) return void planejarComIA({ n: ge.n, tipo: ge.tipo, estilo: ge.estilo, sobre: ge.sobre })
      // a geração roda com o painel fechado: o andamento aparece no cartão da etapa
      fecharPainelIA()
      void gerarPlano(o)
    } else setAviso(skill.id)
  }
  const podeExecutar =
    skill.id === 'motion'
      ? mo.temFalas && !mo.ocupado
      : skill.id === 'gerar'
        ? !gerarOcupado && !planejando && (ge.plano ? ge.nMarcadas > 0 : ge.nLivres > 0)
        : true
  const trabalhando = skill.id === 'gerar' && (planejando || gerarOcupado)
  const rotuloExec =
      skill.id === 'motion' && mo.n
        ? 'Gerar ' + (mo.n === 1 ? '1 motion' : mo.n + ' motions')
        : skill.id === 'gerar'
          ? gerarOcupado
            ? 'Gerando com IA… ' + Math.round(gerarPct * 100) + '%'
            : planejando
              ? 'Planejando com IA… ' + Math.round(planPct * 100) + '%'
              : !ge.plano
                ? 'Planejar com IA'
                : 'Gerar ' + ge.nMarcadas + ' ' + (ge.tipo === 'video' ? (ge.nMarcadas === 1 ? 'vídeo' : 'vídeos') : ge.nMarcadas === 1 ? 'imagem' : 'imagens')
          : ACAO[skill.id]

  const janela = (
    <div
      className={'trjan iajan' + (embutido ? ' iaemb' : '')}
      tabIndex={-1}
      onKeyDown={embutido ? (e) => e.key === 'Escape' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && fecharPainelIA() : undefined}
    >
      <header className="trtopo">
        <span className="iajanico" aria-hidden="true">
          <IconeIA />
        </span>
        <div>
          <b>{aberto?.titulo ?? 'Funções de IA'}</b>
          <span>{aberto?.sub ?? 'Escolha o que a IA vai fazer no seu vídeo'}</span>
        </div>
        <button type="button" className="trx" aria-label="Fechar" onClick={fecharPainelIA}>
          ×
        </button>
      </header>

      {/* com uma função só (Gerar com IA), sem a lista de funções */}
      <div className={'iacorpo' + (ids.length === 1 ? ' so1' : '')}>
        <nav className="ialista" aria-label="Skills">
          {GRUPOS.filter((g) => SKILLS.some((s) => s.grupo === g && ids.includes(s.id))).map((g) => (
            <div key={g} className="iagrupo">
              <h3>{g}</h3>
              {SKILLS.filter((s) => s.grupo === g && ids.includes(s.id)).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={'iask ' + s.tipo + (s.id === atual ? ' on' : '')}
                  aria-current={s.id === atual}
                  onClick={() => (useSkills.setState({ atual: s.id }), setAviso(null))}
                >
                  <IconeSkill id={s.id} />
                  <span>
                    <b>{s.nome}</b>
                    <small>{s.curta}</small>
                  </span>
                  {!s.pronta && <em>em breve</em>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <section className={'iadet ' + skill.tipo} key={skill.id}>
          {/* dentro da coluna do meio, o topo do painel já diz qual é a função */}
          {!embutido && (
          <div className="iadetcab">
            <IconeSkill id={skill.id} />
            <div>
              <h2>{skill.nome}</h2>
              <p>{skill.desc}</p>
            </div>
            <div className="iaselos">
              <span className={'iaselo ' + skill.tipo}>{skill.tipo === 'ia' ? 'Usa IA' : 'No seu computador'}</span>
              <span className={'iaselo custo ' + (skill.custo === 'grátis' ? 'local' : '')}>{skill.custo === 'grátis' ? 'Grátis' : 'Custo ' + skill.custo}</span>
            </div>
          </div>
          )}
          <ol className="iapassos">
            {skill.passos.map((p, i) => (
              <li key={i}>
                <i>{i + 1}</i>
                {p}
              </li>
            ))}
          </ol>
          {skill.id === 'motion' ? <OpcoesMotion n={mo.n} /> : skill.id === 'gerar' ? <OpcoesGerar ge={ge} /> : <Opcoes skill={skill} />}
        </section>
      </div>

      <footer className="trpe iape">
        <div className="iapeinfo">
          {aviso === skill.id ? (
            <span className="iaaviso">Esta skill ainda não está ligada. As opções já ficam guardadas para quando ligarmos a API.</span>
          ) : gerarErro && skill.id === 'gerar' && !gerarOcupado ? (
            <span className="iaerro">{gerarErro}</span>
          ) : skill.pronta ? null : (
            <span className="iadica">{skill.tipo === 'ia' ? 'O custo estimado aparece aqui quando a skill estiver ligada.' : 'Roda no seu computador, sem custo.'}</span>
          )}
        </div>
        <button type="button" className="iacancela" onClick={fecharPainelIA}>
          Cancelar
        </button>
        {/* o custo fica sempre embaixo do botão */}
        <div className="iaexecw">
          <button type="button" className={'iaexec ' + skill.tipo + (trabalhando ? ' processando anelvivo pr-api' : '')} disabled={!podeExecutar} onClick={executar}>
            {/* planejando ou gerando: o botão vai se enchendo com o andamento */}
            {trabalhando && <i className="iaexecfill" style={{ width: (planejando ? planPct : gerarPct) * 100 + '%' }} aria-hidden="true" />}
            {trabalhando ? <span className="iagira" aria-hidden="true" /> : skill.tipo === 'ia' ? <IconeIA /> : <IconeSkill id={skill.id} />}
            {rotuloExec}
          </button>
          {skill.pronta && aviso !== skill.id && <CustoEstimado est={custo} rotulo="Custo estimado" />}
        </div>
      </footer>
    </div>
  )
  if (embutido) return janela
  return (
    <dialog
      ref={ref}
      className="trfoco iafoco"
      aria-label={aberto?.titulo ?? 'Funções de IA'}
      onCancel={(e) => {
        e.preventDefault()
        fecharPainelIA()
      }}
      onClick={(e) => e.target === e.currentTarget && fecharPainelIA()}
    >
      {janela}
    </dialog>
  )
}

/** Motion graphics com a IA: as falas marcadas (ou o roteiro inteiro) e o custo, como em gerarComIA. */
function useMotionIA(comCusto: boolean): { n: number; temFalas: boolean; ocupado: boolean; custo: Estimativa | null } {
  const { items, ranges, edDur } = useTrechos()
  const peds = useEditor((s) => s.moPeds)
  const motions = useEditor((s) => s.motions)
  const ocupado = useMotion((s) => s.ocupado)
  const pedsIA = useMemo(() => moPedidosIA(items, peds, ranges, edDur), [items, peds, ranges, edDur])
  const temFalas = useMemo(() => moFalasIA(items).length > 0, [items])
  let custo: Estimativa | null = null
  if (comCusto && temFalas)
    custo = pedsIA.length
      ? somar({ nome: 'Motions das falas marcadas (Claude)', usd: estimarMotion(moTextoPedidos(items, pedsIA).length, 'pedidos', pedsIA.length) })
      : somar({ nome: 'Motions do roteiro inteiro (Claude)', usd: estimarMotion(moTextoRoteiro(items, motions, ranges, edDur).length, 'auto') })
  return { n: pedsIA.length, temFalas, ocupado, custo }
}

/** Opções da skill Motion graphics: o que a IA vai ler, o estilo e os sons (os mesmos da aba Motion graphics). */
function OpcoesMotion({ n }: { n: number }) {
  const estilo = useMotion((s) => s.estilo)
  const somOn = useMotion((s) => s.somOn)
  const nMotions = useEditor((s) => s.motions.length)
  return (
    <div className="iaopcoes">
      <div className="iaop estilos">
        <div className="iaoprot">
          <b>{n ? (n === 1 ? '1 trecho marcado no roteiro' : n + ' trechos marcados no roteiro') : 'Nada marcado no roteiro'}</b>
          <small>
            {n ? 'A IA cria um motion para cada trecho marcado.' : 'A IA lê o roteiro inteiro e escolhe onde entram os motions. Para escolher você, feche o painel e marque as palavras nas falas.'}
            {nMotions ? ' O vídeo já tem ' + (nMotions === 1 ? '1 motion.' : nMotions + ' motions.') : ''}
          </small>
        </div>
      </div>
      <div className="iaop chips">
        <div className="iaoprot">
          <b>Estilo</b>
        </div>
        <div className="iachips" role="group" aria-label="Estilo dos motions">
          {(Object.keys(MO_EST) as EstiloId[]).map((k) => (
            <button key={k} type="button" className={k === estilo ? 'on' : ''} aria-pressed={k === estilo} onClick={() => definirEstilo(k)}>
              {MO_EST[k].n}
            </button>
          ))}
        </div>
      </div>
      <div className="iaop liga">
        <div className="iaoprot">
          <b>Efeitos sonoros</b>
          <small>Tocam na prévia e vão para a exportação</small>
        </div>
        <button type="button" role="switch" aria-checked={somOn} aria-label="Efeitos sonoros" className={'ialiga' + (somOn ? ' on' : '')} onClick={alternarSom}>
          <i />
        </button>
      </div>
    </div>
  )
}

// ---------- Gerar com IA (Higgsfield) ----------

const ESTILOS_GERAR = [
  { id: 'realista', nome: 'Foto realista' },
  { id: 'cinematografico', nome: 'Cinematográfico' },
  { id: 'ilustracao', nome: 'Ilustração' },
  { id: '3d', nome: '3D' },
  { id: 'minimalista', nome: 'Minimalista' },
  { id: 'aquarela', nome: 'Aquarela' },
]
const DURS = [3, 4, 5, 6, 8, 10]

type OpGerar = ReturnType<typeof useOpGerar>
/** As escolhas de "Gerar com IA" (guardadas como as opções das outras skills) e o custo estimado. */
function useOpGerar(comCusto: boolean) {
  const valores = useSkills((s) => s.valores.gerar)
  const v = <T,>(k: string, p: T): T => (valores?.[k] as T | undefined) ?? p
  const muda = (k: string, x: string | number | boolean) => mudarOpcao('gerar', k, x)
  const tipo = v<'imagem' | 'video'>('tipoHF', 'imagem')
  const motor = v<string>('motor-' + tipo, motorGuardado(tipo))
  const estilo = v('estiloHF', 'realista')
  const duracao = v('dur', 5)
  const n = v('n', 4)
  const sobre = v('sobre', '')
  const plano = useGeracaoIA((s) => s.plano)
  const nLivres = useMemo(() => falasParaPlano().length, [plano])
  const nMarcadas = plano?.filter((it) => it.usar).length ?? 0
  const m = motorHF(motor)
  let custo: Estimativa | null = null
  if (comCusto && m) {
    // primeiro só o plano (Claude); com o plano revisado, as gerações marcadas
    if (!plano)
      custo = somar({
        nome: 'Plano das cenas (Claude)',
        usd: estimarPlanoCenas(roteiroMantido().length + sobre.length + falasParaPlano().reduce((a, f) => a + f.texto.length + 10, 0), n),
      })
    else custo = nMarcadas ? somar({ nome: nMarcadas + ' × ' + m.nome + (tipo === 'video' ? ' (' + duracaoEfetiva({ motor, duracao }) + ' s)' : ''), usd: usdMotor(m, duracao) * nMarcadas }) : null
  }
  return {
    tipo,
    motor,
    estilo,
    duracao,
    n,
    sobre,
    nLivres,
    plano,
    nMarcadas,
    custo,
    muda,
    escolherMotor: (id: string) => {
      muda('motor-' + tipo, id)
      guardarMotor(tipo, id)
    },
  }
}

const mmss = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')

/** O plano da IA no modo automático: cada trecho com a fala e a cena, para revisar, editar ou desmarcar antes de gerar. */
function PlanoGerar({ plano, tipo }: { plano: ItemPlano[]; tipo: 'imagem' | 'video' }) {
  const marcadas = plano.filter((it) => it.usar).length
  const tema = useGeracaoIA((s) => s.tema)
  // o plano chega embaixo das opções: rola até ele
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [])
  return (
    <div className="iaop iagplano" ref={ref}>
      <div className="iagpcab">
        <div>
          <b>O plano da IA</b>
          <small>
            {marcadas} de {plano.length} {plano.length === 1 ? 'trecho' : 'trechos'} · confira {tipo === 'video' ? 'o que cada vídeo vai mostrar' : 'o que cada imagem vai mostrar'} antes de gerar
          </small>
          {tema && (
            <p className="iagptema">
              <em>A IA entendeu:</em> {tema}
            </p>
          )}
        </div>
        <button type="button" className="iagfala" onClick={descartarPlano}>
          Descartar o plano
        </button>
      </div>
      <ol className="iagplista">
        {plano.map((it) => (
          <li key={it.uid} className={it.usar ? '' : 'fora'}>
            <input type="checkbox" checked={it.usar} aria-label={'Gerar a mídia de ' + mmss(it.ini)} onChange={(e) => mudarItemPlano(it.uid, { usar: e.target.checked })} />
            <div className="iagpcorpo">
              <div className="iagpfala">
                <b>{mmss(it.ini)}</b>
                <q>{it.fala}</q>
              </div>
              <textarea rows={2} maxLength={1500} value={it.cena_pt} disabled={!it.usar} aria-label="A cena" onChange={(e) => mudarItemPlano(it.uid, { cena_pt: e.target.value })} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function OpcoesGerar({ ge }: { ge: OpGerar }) {
  const m = motorHF(ge.motor)
  const durOk = duracaoEfetiva({ motor: ge.motor, duracao: ge.duracao })
  const chips = (rot: string, itens: { id: string | number; nome: string; ico?: ReactNode }[], atual: string | number, k: string, cls = '') => (
    <div className={'iachips ' + cls} role="group" aria-label={rot}>
      {itens.map((it) => (
        <button key={it.id} type="button" className={atual === it.id ? 'on' : ''} aria-pressed={atual === it.id} onClick={() => ge.muda(k, it.id)}>
          {it.ico}
          {it.nome}
        </button>
      ))}
    </div>
  )
  return (
    <div className="iaopcoes iagerar">
      <div className="iaop">
        <div className="iaoprot">
          <b>Gerar</b>
          <small>No formato do vídeo ({formatoDoVideo()})</small>
        </div>
        {chips(
          'Gerar',
          [
            {
              id: 'imagem',
              nome: 'Imagem',
              ico: (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <circle cx="8.5" cy="10" r="1.6" />
                  <path d="M21 15l-5-5-7.5 7.5" />
                </svg>
              ),
            },
            {
              id: 'video',
              nome: 'Vídeo curto',
              ico: (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="6" width="13" height="12" rx="2.5" />
                  <path d="M16 10.5l5-3v9l-5-3z" />
                </svg>
              ),
            },
          ],
          ge.tipo,
          'tipoHF',
          'iatipos',
        )}
      </div>
      <div className="iaop">
        <SeletorMotorHF tipo={ge.tipo} valor={ge.motor} escolher={ge.escolherMotor} rotulo={ge.tipo === 'video' ? 'Motor de vídeo' : 'Motor de imagem'} />
      </div>
      {!ge.plano && (
        <div className="iagsobre">
          <BotaoSobreVideo valor={ge.sobre} mudar={(v) => ge.muda('sobre', v)} />
        </div>
      )}
      {ge.plano ? (
        <PlanoGerar plano={ge.plano} tipo={ge.tipo} />
      ) : (
        <div className="iaop">
          <div className="iaoprot">
            <b>Até quantas</b>
            <small>{ge.nLivres ? ge.nLivres + (ge.nLivres === 1 ? ' fala sem mídia' : ' falas sem mídia') + ' · a IA só escolhe as que pedem uma mídia' : 'Todas as falas já têm mídia'}</small>
          </div>
          <div className="iafaixa">
            <input type="range" min={1} max={12} value={ge.n} aria-label="Quantas mídias" style={{ ['--p' as string]: ((ge.n - 1) / 11) * 100 + '%' }} onChange={(e) => ge.muda('n', Number(e.target.value))} />
            <b>{ge.n}</b>
          </div>
        </div>
      )}
      <div className="iaop">
        <div className="iaoprot">
          <b>Estilo</b>
        </div>
        {chips('Estilo', ESTILOS_GERAR, ge.estilo, 'estiloHF')}
      </div>
      {ge.tipo === 'video' && (
        <div className="iaop">
          <div className="iaoprot">
            <b>Duração</b>
            <small>{m && durOk !== ge.duracao ? 'O ' + m.nome + ' faz ' + durOk + ' s' : 'Cada vídeo'}</small>
          </div>
          {chips(
            'Duração',
            DURS.map((d) => ({ id: d, nome: d + ' s' })),
            ge.duracao,
            'dur',
          )}
        </div>
      )}
    </div>
  )
}

// ---------- opções das skills (ainda sem efeito: ficam guardadas para quando a API for ligada) ----------

function Opcoes({ skill }: { skill: Skill }) {
  return (
    <div className="iaopcoes">
      {skill.opcoes.map((o) => (
        <Linha key={o.id} o={o} dica={'dica' in o ? o.dica : undefined}>
          <Controle skill={skill} o={o} />
        </Linha>
      ))}
    </div>
  )
}

function Linha({ o, dica, children }: { o: Opcao; dica?: string; children: ReactNode }) {
  return (
    <div className={'iaop ' + o.tipo}>
      <div className="iaoprot">
        <b>{o.rotulo}</b>
        {dica && <small>{dica}</small>}
      </div>
      {children}
    </div>
  )
}

function Controle({ skill, o }: { skill: Skill; o: Opcao }) {
  const v = valorOpcao(skill, o)
  const muda = (x: string | string[] | number | boolean) => mudarOpcao(skill.id, o.id, x)
  if (o.tipo === 'chips') {
    const lista = Array.isArray(v) ? v : [String(v)]
    return (
      <div className="iachips" role="group" aria-label={o.rotulo}>
        {o.itens.map((it) => {
          const on = lista.includes(it)
          return (
            <button key={it} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => (o.varios ? muda(on ? (lista.length > 1 ? lista.filter((x) => x !== it) : lista) : [...lista, it]) : muda(it))}>
              {o.varios && <i aria-hidden="true" />}
              {it}
            </button>
          )
        })}
      </div>
    )
  }
  if (o.tipo === 'faixa') {
    const n = Number(v)
    const p = ((n - o.min) / (o.max - o.min)) * 100
    return (
      <div className="iafaixa">
        <input type="range" min={o.min} max={o.max} step={o.passo || 1} value={n} aria-label={o.rotulo} style={{ ['--p' as string]: p + '%' }} onChange={(e) => muda(Number(e.target.value))} />
        <b>
          {n} {o.un}
        </b>
      </div>
    )
  }
  if (o.tipo === 'liga')
    return (
      <button type="button" role="switch" aria-checked={!!v} aria-label={o.rotulo} className={'ialiga' + (v ? ' on' : '')} onClick={() => muda(!v)}>
        <i />
      </button>
    )
  return (
    <div className="iaestilos" role="group" aria-label={o.rotulo}>
      {o.itens.map((it) => (
        <button key={it.nome} type="button" className={v === it.nome ? 'on' : ''} aria-pressed={v === it.nome} onClick={() => muda(it.nome)}>
          <span className={'ialeg ' + it.ex}>
            <span>Isso é</span> <span className="d">muito</span> <span>fácil</span>
          </span>
          <small>{it.nome}</small>
        </button>
      ))}
    </div>
  )
}

// ---------- ícones das skills ----------

const ICONES: Record<IdSkill, ReactNode> = {
  gerar: (
    <>
      <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
      <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </>
  ),
  motion: (
    <>
      <path d="M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16" />
      <rect x="3" y="4" width="8" height="5" rx="1.5" />
      <path d="M14 20h6" />
    </>
  ),
  trilha: (
    <>
      <path d="M9 18V6l11-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  sfx: (
    <>
      <path d="M4 10v4h3l5 4V6L7 10z" />
      <path d="M16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  zoom: (
    <>
      <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
    </>
  ),
  legendas: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M7 15h4M13 15h4M7 11.5h2M11 11.5h6" />
    </>
  ),
  numeros: (
    <>
      <path d="M4 20V14M10 20V9M16 20V12M22 20H2" />
      <path d="M4 9l6-4 6 3 5-4" />
    </>
  ),
  reels: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 9.5v5l4-2.5z" />
    </>
  ),
  titulos: (
    <>
      <path d="M4 6h16M4 11h10M4 16h13M4 20h7" />
    </>
  ),
  traducao: (
    <>
      <path d="M3 5h9M7.5 3v2M5 5c1 4 3.5 6.5 7 8M10 5c-.8 3.5-3 6.5-6.5 8.5" />
      <path d="M12.5 21l4-9.5 4 9.5M14 17.5h5" />
    </>
  ),
}

export function IconeSkill({ id }: { id: IdSkill }) {
  return (
    <svg className="iaskico" viewBox="0 0 24 24" aria-hidden="true">
      {ICONES[id]}
    </svg>
  )
}
