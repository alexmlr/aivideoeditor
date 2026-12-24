// Painel das funções de IA de uma etapa (abrirPainelIA): janela grande no centro, com o resto da tela desfocado. À
// esquerda, as skills daquela etapa; à direita, as opções da escolhida; embaixo, o custo e o botão de executar.
// Ligadas: "Minhas mídias" (insercaoIA.ts, as mídias são escolhidas aqui mesmo), "Motion graphics" e "Gerar com IA"
// (geracaoIA.ts, Higgsfield com o motor escolhido). As outras têm as opções e o "em breve".
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { useTrechos } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarInserirIA, estimarMotion, estimarTermoInsert, somar, type Estimativa } from './estimativaIA'
import { duracaoEfetiva, falaNaAgulha, falasSemMidia, formatoDoVideo, gerarUma, preencherComIA, useGeracaoIA } from './geracaoIA'
import { guardarMotor, motorGuardado, motorHF, usdMotor } from './higgsfield'
import { previaAtual } from './previa'
import { SeletorMotorHF } from './SeletorMotorHF'
import { fmtDur } from './formato'
import { IconeIA } from './IconeIA'
import { alternarSelIA, definirSelIA, enviarRoteiroIA, falasParaIA, iniciarInsIA, LOTE_IA, tirarRoteiroIA, useInsIA } from './insercaoIA'
import { MO_EST, type EstiloId } from './motionDesenho'
import { alternarSom, definirEstilo, gerarComIA, useMotion } from './motionEstado'
import { usePool, type MidiaPool, type PastaPool } from './pool'
import { useEditor } from './store'
import { ACCEPT_ROTEIRO } from './roteiroIA'
import { fecharPainelIA, GRUPOS, mudarOpcao, SKILLS, skillPorId, useSkills, valorOpcao, type IdSkill, type Opcao, type Skill } from './skillsIA'
import './skillsIA.css'

/** Texto do botão de executar de cada skill. */
const ACAO: Record<IdSkill, string> = {
  minhas: 'Inserir com IA',
  motion: 'Gerar os motions',
  banco: 'Buscar e inserir',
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

export function PainelSkillsIA() {
  const { sel, enviando, erro, roteiro, lote } = useInsIA()
  const atual = useSkills((s) => s.atual)
  const aberto = useSkills((s) => s.aberto)
  useSkills((s) => s.valores)
  const ids = aberto?.ids ?? SKILLS.map((s) => s.id)
  const gerarOcupado = useGeracaoIA((s) => s.ocupado)
  const skill = skillPorId(atual)
  const admin = useEhAdmin()
  const { items } = useTrechos()
  const ref = useRef<HTMLDialogElement>(null)
  const [aviso, setAviso] = useState<IdSkill | null>(null)

  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    d?.querySelector<HTMLElement>('.iajan')?.focus()
  }, [])

  // custo estimado de "Minhas mídias": o roteiro cortado (+ o planejado) + uma imagem por mídia escolhida
  const chars = useMemo(() => falasParaIA().reduce((a, f) => a + f.texto.length + 24, 0), [items]) + (roteiro?.texto.length || 0)
  const custoMinhas = admin && atual === 'minhas' && sel.length ? somar({ nome: 'Inserção com IA (Claude Opus 5.5, ' + sel.length + ' imagem(ns))', usd: custoEmLotes(chars, sel.length) }) : null
  const mo = useMotionIA(admin && atual === 'motion')
  const ge = useOpGerar(admin && atual === 'gerar')
  const custo = atual === 'motion' ? mo.custo : atual === 'gerar' ? ge.custo : custoMinhas

  const executar = () => {
    if (skill.id === 'motion') {
      // os motions são criados com o painel fechado: o andamento aparece embaixo do botão
      fecharPainelIA()
      void gerarComIA()
    } else if (skill.id === 'gerar') {
      // a geração roda com o painel fechado: o andamento aparece no cartão da etapa
      fecharPainelIA()
      const o = { tipo: ge.tipo, motor: ge.motor, estilo: ge.estilo, duracao: ge.duracao }
      void (ge.modo === 'auto' ? preencherComIA({ ...o, n: ge.n }) : gerarUma({ ...o, cena: ge.cena.trim() }))
    } else if (skill.id === 'minhas') void iniciarInsIA().then(() => !useInsIA.getState().ativo && fecharPainelIA())
    else setAviso(skill.id)
  }
  const podeExecutar =
    skill.id === 'motion'
      ? mo.temFalas && !mo.ocupado && !enviando
      : skill.id === 'gerar'
        ? !gerarOcupado && (ge.modo === 'auto' ? ge.nLivres > 0 : !!ge.cena.trim())
        : skill.pronta
          ? sel.length > 0 && !enviando
          : true
  const rotuloExec = enviando
    ? 'Inserindo com IA…' + (lote ? ' (parte ' + lote.i + ' de ' + lote.n + ')' : '')
    : skill.id === 'minhas'
      ? sel.length
        ? 'Inserir ' + (sel.length === 1 ? '1 mídia' : sel.length + ' mídias')
        : 'Escolha as mídias'
      : skill.id === 'motion' && mo.n
        ? 'Gerar ' + (mo.n === 1 ? '1 motion' : mo.n + ' motions')
        : skill.id === 'gerar'
          ? gerarOcupado
            ? 'Gerando outra mídia…'
            : ge.modo === 'auto'
              ? 'Gerar ' + ge.n + ' ' + (ge.tipo === 'video' ? (ge.n === 1 ? 'vídeo' : 'vídeos') : ge.n === 1 ? 'imagem' : 'imagens')
              : ge.tipo === 'video'
                ? 'Gerar o vídeo'
                : 'Gerar a imagem'
          : ACAO[skill.id]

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
      <div className="trjan iajan" tabIndex={-1}>
        <header className="trtopo">
          <span className="iajanico" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>{aberto?.titulo ?? 'Funções de IA'}</b>
            <span>{aberto?.sub ?? 'Escolha o que a IA vai fazer no seu vídeo'}</span>
          </div>
          <button type="button" className="trx" aria-label="Fechar" onClick={fecharPainelIA} disabled={enviando}>
            ×
          </button>
        </header>

        <div className="iacorpo">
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
                    disabled={enviando && s.id !== atual}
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
            <ol className="iapassos">
              {skill.passos.map((p, i) => (
                <li key={i}>
                  <i>{i + 1}</i>
                  {p}
                </li>
              ))}
            </ol>
            {skill.id === 'minhas' ? <EscolhaMinhas /> : skill.id === 'motion' ? <OpcoesMotion n={mo.n} /> : skill.id === 'gerar' ? <OpcoesGerar ge={ge} /> : <Opcoes skill={skill} />}
          </section>
        </div>

        <footer className="trpe iape">
          <div className="iapeinfo">
            {aviso === skill.id ? (
              <span className="iaaviso">Esta skill ainda não está ligada. As opções já ficam guardadas para quando ligarmos a API.</span>
            ) : erro && skill.id === 'minhas' ? (
              <span className="iaerro">{erro}</span>
            ) : skill.pronta ? null : (
              <span className="iadica">{skill.tipo === 'ia' ? 'O custo estimado aparece aqui quando a skill estiver ligada.' : 'Roda no seu computador, sem custo.'}</span>
            )}
          </div>
          <button type="button" className="iacancela" onClick={fecharPainelIA} disabled={enviando}>
            Cancelar
          </button>
          {/* o custo fica sempre embaixo do botão */}
          <div className="iaexecw">
            <button type="button" className={'iaexec ' + skill.tipo + (enviando ? ' indo' : '')} disabled={!podeExecutar} onClick={executar}>
              {enviando ? <span className="iagira" aria-hidden="true" /> : skill.tipo === 'ia' ? <IconeIA /> : <IconeSkill id={skill.id} />}
              {rotuloExec}
            </button>
            {skill.pronta && aviso !== skill.id && <CustoEstimado est={custo} rotulo="Custo estimado" />}
          </div>
        </footer>
      </div>
    </dialog>
  )
}

/** Cada lote de até LOTE_IA mídias é um pedido, e todos levam o roteiro inteiro. */
function custoEmLotes(chars: number, n: number) {
  let usd = 0
  for (let i = 0; i < n; i += LOTE_IA) usd += estimarInserirIA(chars, Math.min(LOTE_IA, n - i))
  return usd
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
            {n
              ? 'A IA cria um motion para cada trecho marcado.'
              : 'A IA lê o roteiro inteiro e escolhe onde entram os motions. Para escolher você, feche o painel e marque as palavras nas falas.'}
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
  const modo = v<'eu' | 'auto'>('modo', 'eu')
  const tipo = v<'imagem' | 'video'>('tipoHF', 'imagem')
  const motor = v<string>('motor-' + tipo, motorGuardado(tipo))
  const estilo = v('estiloHF', 'realista')
  const duracao = v('dur', 5)
  const n = v('n', 4)
  const cena = v('cena', '')
  const nLivres = useMemo(() => (modo === 'auto' ? falasSemMidia().length : 0), [modo]) // eslint-disable-line react-hooks/exhaustive-deps
  const m = motorHF(motor)
  let custo: Estimativa | null = null
  if (comCusto && m) {
    const um = usdMotor(m, duracao)
    const q = modo === 'auto' ? Math.min(n, nLivres || n) : 1
    const partes = [{ nome: q + ' × ' + m.nome + (tipo === 'video' ? ' (' + duracaoEfetiva({ motor, duracao }) + ' s)' : ''), usd: um * q }]
    if (modo === 'auto') partes.push({ nome: 'Cenas escritas pela IA (Claude)', usd: estimarTermoInsert(falasSemMidia().reduce((a, f) => a + f.texto.length + 10, 0)) })
    custo = somar(...partes)
  }
  return {
    modo,
    tipo,
    motor,
    estilo,
    duracao,
    n,
    cena,
    nLivres,
    custo,
    muda,
    escolherMotor: (id: string) => {
      muda('motor-' + tipo, id)
      guardarMotor(tipo, id)
    },
  }
}

function OpcoesGerar({ ge }: { ge: OpGerar }) {
  const m = motorHF(ge.motor)
  const durOk = duracaoEfetiva({ motor: ge.motor, duracao: ge.duracao })
  const chips = (rot: string, itens: { id: string | number; nome: string }[], atual: string | number, k: string) => (
    <div className="iachips" role="group" aria-label={rot}>
      {itens.map((it) => (
        <button key={it.id} type="button" className={atual === it.id ? 'on' : ''} aria-pressed={atual === it.id} onClick={() => ge.muda(k, it.id)}>
          {it.nome}
        </button>
      ))}
    </div>
  )
  return (
    <div className="iaopcoes iagerar">
      <div className="iaop iagmodo">
        <div className="iaoprot">
          <b>Como</b>
        </div>
        <div className="iagmodos" role="radiogroup" aria-label="Como gerar">
          <button type="button" role="radio" aria-checked={ge.modo === 'eu'} className={ge.modo === 'eu' ? 'on' : ''} onClick={() => ge.muda('modo', 'eu')}>
            <b>Eu descrevo a cena</b>
            <small>A mídia entra em Minhas mídias › Geradas com IA, para você arrastar.</small>
          </button>
          <button type="button" role="radio" aria-checked={ge.modo === 'auto'} className={ge.modo === 'auto' ? 'on' : ''} onClick={() => ge.muda('modo', 'auto')}>
            <b>Preencher os trechos vazios</b>
            <small>A IA escolhe as falas sem mídia, escreve a cena e já coloca na linha do tempo.</small>
          </button>
        </div>
      </div>
      <div className="iaop">
        <div className="iaoprot">
          <b>Gerar</b>
          <small>No formato do vídeo ({formatoDoVideo()})</small>
        </div>
        {chips(
          'Gerar',
          [
            { id: 'imagem', nome: 'Imagem' },
            { id: 'video', nome: 'Vídeo curto' },
          ],
          ge.tipo,
          'tipoHF',
        )}
      </div>
      <div className="iaop">
        <SeletorMotorHF tipo={ge.tipo} valor={ge.motor} escolher={ge.escolherMotor} rotulo={ge.tipo === 'video' ? 'Motor de vídeo' : 'Motor de imagem'} />
      </div>
      {ge.modo === 'eu' ? (
        <div className="iaop iagcena">
          <div className="iaoprot iagcenarot">
            <b>A cena</b>
            <button
              type="button"
              className="iagfala"
              title="Usa o texto da fala onde está a agulha"
              onClick={() => {
                const t = falaNaAgulha(previaAtual.p?.currentTime ?? 0)
                if (t) ge.muda('cena', t)
              }}
            >
              Usar a fala da agulha
            </button>
          </div>
          <textarea
            rows={3}
            maxLength={1500}
            value={ge.cena}
            placeholder="Ex.: uma equipe planejando metas num quadro branco, escritório moderno com luz natural"
            onChange={(e) => ge.muda('cena', e.target.value)}
          />
        </div>
      ) : (
        <div className="iaop">
          <div className="iaoprot">
            <b>Quantas</b>
            <small>{ge.nLivres ? ge.nLivres + (ge.nLivres === 1 ? ' fala sem mídia' : ' falas sem mídia') : 'Todas as falas já têm mídia'}</small>
          </div>
          <div className="iafaixa">
            <input
              type="range"
              min={1}
              max={12}
              value={ge.n}
              aria-label="Quantas mídias"
              style={{ ['--p' as string]: ((ge.n - 1) / 11) * 100 + '%' }}
              onChange={(e) => ge.muda('n', Number(e.target.value))}
            />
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
            <button
              key={it}
              type="button"
              className={on ? 'on' : ''}
              aria-pressed={on}
              onClick={() => (o.varios ? muda(on ? (lista.length > 1 ? lista.filter((x) => x !== it) : lista) : [...lista, it]) : muda(it))}
            >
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

// ---------- Minhas mídias: escolher as mídias aqui mesmo ----------

/** Mídias de uma pasta, com as das subpastas. */
function idsDaPasta(pastas: PastaPool[], midias: MidiaPool[], id: string): string[] {
  const dentro = new Set([id])
  for (let mudou = true; mudou; ) {
    mudou = false
    for (const p of pastas)
      if (p.pai && dentro.has(p.pai) && !dentro.has(p.id)) {
        dentro.add(p.id)
        mudou = true
      }
  }
  return midias.filter((m) => m.pasta && dentro.has(m.pasta)).map((m) => m.id)
}

function EscolhaMinhas() {
  const { midias, pastas } = usePool()
  const { sel, enviando } = useInsIA()
  const [filtro, setFiltro] = useState<string>('todas')
  const raiz = pastas.filter((p) => !p.pai)
  const lista = useMemo(() => {
    if (filtro === 'todas') return midias
    if (filtro === 'soltas') return midias.filter((m) => !m.pasta)
    const ids = new Set(idsDaPasta(pastas, midias, filtro))
    return midias.filter((m) => ids.has(m.id))
  }, [filtro, midias, pastas])
  const todasDaqui = lista.length > 0 && lista.every((m) => sel.includes(m.id))
  const nSoltas = midias.filter((m) => !m.pasta).length

  return (
    <div className="iaminhas">
      <div className="iamtopo">
        <div className="iachips" role="group" aria-label="Pastas">
          <button type="button" className={filtro === 'todas' ? 'on' : ''} onClick={() => setFiltro('todas')}>
            Todas <span>{midias.length}</span>
          </button>
          {raiz.map((p) => (
            <button key={p.id} type="button" className={filtro === p.id ? 'on' : ''} onClick={() => setFiltro(p.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              </svg>
              {p.nome} <span>{idsDaPasta(pastas, midias, p.id).length}</span>
            </button>
          ))}
          {raiz.length > 0 && nSoltas > 0 && (
            <button type="button" className={filtro === 'soltas' ? 'on' : ''} onClick={() => setFiltro('soltas')}>
              Fora das pastas <span>{nSoltas}</span>
            </button>
          )}
        </div>
        <div className="iamacoes">
          <b>{sel.length === 1 ? '1 escolhida' : sel.length + ' escolhidas'}</b>
          <button
            type="button"
            disabled={!lista.length || enviando}
            onClick={() => {
              const ids = lista.map((m) => m.id)
              definirSelIA(todasDaqui ? sel.filter((id) => !ids.includes(id)) : [...sel, ...ids])
            }}
          >
            {todasDaqui ? 'Tirar todas daqui' : 'Escolher todas daqui'}
          </button>
          <button type="button" disabled={!sel.length || enviando} onClick={() => definirSelIA([])}>
            Limpar
          </button>
        </div>
      </div>
      <div className="iamgrade">
        {lista.length ? (
          lista.map((m) => {
            const ordem = sel.indexOf(m.id)
            return (
              <button
                key={m.id}
                type="button"
                className={'iamid' + (ordem >= 0 ? ' on' : '')}
                aria-pressed={ordem >= 0}
                title={m.nome}
                disabled={enviando}
                onClick={() => alternarSelIA(m.id)}
              >
                <span className="iamthumb">
                  {m.thumb ? <img src={m.thumb} alt="" draggable={false} /> : <i />}
                  {m.video && (
                    <em>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
                      </svg>
                      {m.dur ? fmtDur(m.dur) : ''}
                    </em>
                  )}
                  <span className="iamcheck">{ordem >= 0 ? ordem + 1 : ''}</span>
                </span>
                <small>{m.nome}</small>
              </button>
            )
          })
        ) : (
          <p className="iamvazio">{midias.length ? 'Nenhuma mídia nesta pasta.' : 'Envie mídias em Minhas mídias para a IA poder usar.'}</p>
        )}
      </div>
      <RoteiroGuia />
    </div>
  )
}

/** Roteiro planejado (opcional): a IA segue as indicações dele. */
function RoteiroGuia() {
  const { roteiro, lendoRoteiro, erroRoteiro, enviando } = useInsIA()
  const arq = useRef<HTMLInputElement>(null)
  const [sobre, setSobre] = useState(false)
  return (
    <div
      className={'iaguia' + (sobre ? ' sobre' : '') + (roteiro ? ' tem' : '')}
      onDragOver={(e) => (e.preventDefault(), setSobre(true))}
      onDragLeave={() => setSobre(false)}
      onDrop={(e) => {
        e.preventDefault()
        setSobre(false)
        const f = e.dataTransfer.files[0]
        if (f && !enviando) void enviarRoteiroIA(f)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5M9 13h6M9 17h4" />
      </svg>
      <div>
        {roteiro ? (
          <>
            <b title={roteiro.nome}>{roteiro.nome}</b>
            <small>
              {roteiro.comMidia != null ? (roteiro.comMidia === 1 ? '1 linha com mídia' : roteiro.comMidia + ' linhas com mídia') : roteiro.linhas + ' linhas de texto'}
              {roteiro.cortado ? ' · muito longo: vai só o começo' : ' · a IA vai seguir este roteiro'}
            </small>
          </>
        ) : (
          <>
            <b>
              Guiar com o meu roteiro <em>(opcional)</em>
            </b>
            <small>Duas colunas: a mídia (nome do arquivo ou uma descrição) e o texto da fala. DOCX, PDF, XLSX, CSV ou TXT.</small>
          </>
        )}
        {erroRoteiro && <small className="iaerro">{erroRoteiro}</small>}
      </div>
      <button type="button" onClick={() => arq.current?.click()} disabled={lendoRoteiro || enviando}>
        {lendoRoteiro ? 'Lendo…' : roteiro ? 'Trocar' : 'Enviar roteiro'}
      </button>
      {roteiro && (
        <button type="button" className="iaguiax" onClick={tirarRoteiroIA} disabled={enviando} aria-label="Tirar o roteiro" title="Tirar o roteiro">
          ×
        </button>
      )}
      <input
        ref={arq}
        type="file"
        accept={ACCEPT_ROTEIRO}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void enviarRoteiroIA(f)
        }}
      />
    </div>
  )
}

// ---------- ícones das skills ----------

const ICONES: Record<IdSkill, ReactNode> = {
  minhas: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="8.5" cy="10" r="1.6" />
      <path d="M21 15l-5-5-7.5 7.5" />
    </>
  ),
  banco: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5M8 10.5h5M10.5 8v5" />
    </>
  ),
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
