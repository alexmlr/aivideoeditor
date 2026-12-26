// Finalização, "Para publicar": o que a IA vai fazer com o vídeo pronto (cortes em 9:16, textos e tradução). Ainda não está
// ligado: cada função abre uma janela com o que ela faz e as opções, que ficam guardadas enquanto o app está aberto.
import { useLayoutEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { BotaoFechar } from './BotaoFechar'
import { Cena } from './CenaIA'
import { CENAS_PUBLICAR } from './CenasBreve'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { Chave, Escolha } from './PecasMeio'
import './paraPublicar.css'

type Id = 'reels' | 'titulos' | 'traducao'
type Valor = string | string[] | boolean
/** Uma escolha entre os itens (padrão = um deles), várias (padrão = lista) ou liga e desliga (sem itens). */
interface Opcao {
  id: string
  nome: string
  itens?: string[]
  padrao: Valor
}
interface Funcao {
  id: Id
  nome: string
  curto: string
  desc: string
  /** O texto do botão. */
  acao: string
  /** O desenho do ícone. */
  d: string
  opcoes: Opcao[]
}

/** Um aviãozinho de papel. */
const IC_PUBLICAR = 'M20.5 4L3.5 10.4l6.6 3.5 3.5 6.6zM20.5 4L10.1 13.9'

const FUNCOES: Funcao[] = [
  {
    id: 'reels',
    nome: 'Reels e Shorts',
    curto: 'Reels',
    desc: 'Acha os trechos com gancho forte e monta versões curtas em 9:16, prontas para as redes.',
    acao: 'Criar os cortes',
    d: 'M9.5 3h5A2.5 2.5 0 0 1 17 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 18.5v-13A2.5 2.5 0 0 1 9.5 3zM10.8 9.3v5.4l4.2-2.7z',
    opcoes: [
      { id: 'qtd', nome: 'Quantos cortes', itens: ['3', '5', '8'], padrao: '3' },
      { id: 'enq', nome: 'Enquadramento', itens: ['Seguir o rosto', 'Centro'], padrao: 'Seguir o rosto' },
      { id: 'dur', nome: 'Duração', itens: ['15 a 30 s', '30 a 60 s', 'Até 90 s'], padrao: '30 a 60 s' },
      { id: 'leg', nome: 'Legendas animadas nos cortes', padrao: true },
    ],
  },
  {
    id: 'titulos',
    nome: 'Títulos e capítulos',
    curto: 'Títulos',
    desc: 'Escreve título, descrição, capítulos com tempo e tags a partir do que foi falado.',
    acao: 'Escrever os textos',
    d: 'M4 6.5h16M4 11h10M4 15.5h13M4 20h7',
    opcoes: [
      { id: 'itens', nome: 'O que escrever', itens: ['Título', 'Descrição', 'Capítulos', 'Tags'], padrao: ['Título', 'Descrição', 'Capítulos', 'Tags'] },
      { id: 'rede', nome: 'Para', itens: ['YouTube', 'Instagram', 'TikTok', 'LinkedIn'], padrao: 'YouTube' },
      { id: 'tom', nome: 'Tom', itens: ['Informativo', 'Chamativo', 'Descontraído'], padrao: 'Informativo' },
    ],
  },
  {
    id: 'traducao',
    nome: 'Tradução e dublagem',
    curto: 'Tradução',
    desc: 'Traduz as falas para legenda em outro idioma ou dubla com a sua própria voz.',
    acao: 'Traduzir',
    d: 'M3.5 5.5h9M8 3.5v2M5.5 5.5c1 4 3.5 6.5 7 8M10.5 5.5c-.8 3.5-3 6.5-6.5 8.5M12.5 20.5l4-9.5 4 9.5M14 17.5h5',
    opcoes: [
      { id: 'lang', nome: 'Idioma', itens: ['Inglês', 'Espanhol', 'Francês', 'Italiano', 'Alemão'], padrao: 'Inglês' },
      { id: 'saida', nome: 'Resultado', itens: ['Só legenda', 'Dublagem com a sua voz'], padrao: 'Só legenda' },
    ],
  },
]

/** As opções que o usuário mexeu ("função/opção" → valor). */
const useOpcoes = create<Record<string, Valor>>(() => ({}))

export function ParaPublicar() {
  const [aberta, setAberta] = useState<Id | null>(null)
  return (
    <section className="bloco exppub pr-api" aria-label="Para publicar">
      <header className="blcab">
        <span className="blic" data-n="4" aria-hidden="true">
          <Traco d={IC_PUBLICAR} />
        </span>
        <div>
          <b>Para publicar</b>
          <small>A IA prepara o vídeo para as redes</small>
        </div>
      </header>
      <div className="exppubl">
        {FUNCOES.map((f) => (
          <button key={f.id} type="button" onClick={() => setAberta(f.id)}>
            <span className="blic" aria-hidden="true">
              <Traco d={f.d} />
            </span>
            <span>
              <b>
                {f.nome} <em>em breve</em>
              </b>
              <small>{f.desc}</small>
            </span>
          </button>
        ))}
      </div>
      {aberta && <Janela atual={aberta} escolher={setAberta} fechar={() => setAberta(null)} />}
    </section>
  )
}

function Janela({ atual, escolher, fechar }: { atual: Id; escolher: (id: Id) => void; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const valores = useOpcoes()
  const [avisada, setAvisada] = useState<Id | null>(null)
  const f = FUNCOES.find((x) => x.id === atual)!

  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Para publicar"
      onCancel={(e) => {
        e.preventDefault()
        fechar()
      }}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan ppjan pr-api">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>Para publicar</b>
            <span>A IA prepara o vídeo para as redes</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <Escolha rotulo="Função" atual={atual} escolher={escolher} opcoes={FUNCOES.map((x) => ({ id: x.id, n: x.nome, ia: true, d: x.d }))} />
        <article className="vzdet" key={f.id}>
          <div className="vzdettxt">
            <b>
              {f.nome} <small>em breve</small>
            </b>
            <p>{f.desc}</p>
          </div>
          <Cena k={f.id}>{CENAS_PUBLICAR[f.id]}</Cena>
        </article>
        <div className="ppopcoes">
          {f.opcoes.map((o) => (
            <Linha key={f.id + o.id} o={o} v={valores[f.id + '/' + o.id] ?? o.padrao} mudar={(v) => useOpcoes.setState({ [f.id + '/' + o.id]: v })} />
          ))}
        </div>
        <footer className="vzacao">
          <button type="button" className="vzgrad" onClick={() => setAvisada(f.id)}>
            <IconeIA />
            <span>{f.acao}</span>
          </button>
          {avisada === f.id && (
            <p className="ppaviso" role="status">
              Esta função ainda não está ligada. As opções já ficam guardadas para quando ela chegar.
            </p>
          )}
        </footer>
      </div>
    </dialog>
  )
}

function Linha({ o, v, mudar }: { o: Opcao; v: Valor; mudar: (v: Valor) => void }) {
  if (!o.itens)
    return (
      <div className="larga">
        <Chave on={!!v} mudar={mudar} rotulo={o.nome}>
          {o.nome}
        </Chave>
      </div>
    )
  if (Array.isArray(v))
    return (
      <div className="larga">
        <span>{o.nome}</span>
        <div className="mecats" role="group" aria-label={o.nome}>
          {o.itens.map((it) => {
            const on = v.includes(it)
            // sempre sobra uma
            return (
              <button key={it} type="button" aria-pressed={on} onClick={() => mudar(on ? (v.length > 1 ? v.filter((x) => x !== it) : v) : [...v, it])}>
                <Traco d={on ? 'M6 12.5l4 4 8-9' : 'M12 6v12M6 12h12'} />
                {it}
              </button>
            )
          })}
        </div>
      </div>
    )
  return (
    <div className={o.itens.length > 3 || o.itens.join('').length > 24 ? 'larga' : undefined}>
      <span>{o.nome}</span>
      <Escolha rotulo={o.nome} atual={String(v)} escolher={mudar} opcoes={o.itens.map((it) => ({ id: it, n: it }))} />
    </div>
  )
}
