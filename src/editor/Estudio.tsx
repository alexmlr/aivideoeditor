// O estúdio: a janela em que a pessoa faz um motion do zero. À esquerda, o que pôr no quadro; no meio, o quadro do vídeo e as camadas com o tempo de cada
// uma; à direita, os controles do que está escolhido. No fim, ele vai para o vídeo, vira um template dela ou serve de partida para a Zivo IA criar um
// completo. O que ela está montando fica em estudioEstado.ts.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { numerar } from '../core/motionLivre'
import { ACCEPT_MIDIAS } from '../media/converter'
import { irCriar } from './abaMeio'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { criarDoDesenho, custoDoDesenho, type Quantos } from './criacaoKit'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { Ajustes } from './EstudioAjustes'
import { Camadas } from './EstudioCamadas'
import { Comeco } from './EstudioComeco'
import {
  apagarEscolhidas, capaDoDesenho, colar, copiarEscolhidas, desfazer, duplicarEscolhidas, escolher, escolherTudo, fecharEstudio, guardadoComoEsta, guardarComoTemplate, MAX_NOME,
  moverEscolhidas, nomear, pausarEstudio, porForma, porImagem, porLogo, porTexto, recomecar, refazer, tocarEstudio, usarNoVideo, useEstudio, verNosTemplates,
} from './estudioEstado'
import { MenuCamada } from './EstudioMenu'
import { Palco } from './EstudioPalco'
import { DesenhoForma, FORMAS, IC } from './EstudioPecas'
import { IC_CERTO } from './iconesEdicao'
import { IconeIA } from './IconeIA'
import { useMarca } from './marca'
import { useMotion } from './motionEstado'
import { IC_LAPIS } from './PecasCriadas'
import { Quantidade } from './PecasCriar'
import './criarTemplate.css'
import './estudio.css'

const IC_GUARDA = 'M7.5 4.5h9a1.5 1.5 0 0 1 1.5 1.5v13.5l-6-4-6 4V6a1.5 1.5 0 0 1 1.5-1.5z'
/** O que abre por cima da janela e cuida das próprias teclas. */
const ABERTOS = '.mtxflista,.corjan,.mmenu,.trpainel'
/** O que vai para a área de transferência: na volta, quem cola são as camadas guardadas aqui. */
const MARCA = 'zivo-camadas'

export function Estudio() {
  const aberto = useEstudio((s) => s.aberto)
  return aberto ? <Janela /> : null
}

function Janela() {
  const ref = useRef<HTMLDialogElement>(null)
  const jan = useRef<HTMLDivElement>(null)
  const montando = useEstudio((s) => !!s.d)
  const de = useEstudio((s) => s.de.k)
  const nome = useEstudio((s) => s.nome)
  const [saindo, setSaindo] = useState(false)
  // (o que foi feito do zero continua guardado; o que já estava no vídeo ou num template, não: aí ela escolhe)
  const fechar = () => {
    const { mudou, de } = useEstudio.getState()
    if (mudou && (de.k === 'motion' || de.k === 'kit')) setSaindo(true)
    else fecharEstudio()
  }
  const fecharAgora = useRef(fechar)
  useEffect(() => {
    fecharAgora.current = fechar
  })
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
    jan.current?.focus({ preventScroll: true })
  }, [])
  useTeclas(jan, fecharAgora)
  // depois do mouse, as teclas voltam a ser do quadro
  const soltarFoco = () => {
    if (document.activeElement?.matches('button,input[type=range],input[type=file]')) jan.current?.focus({ preventScroll: true })
  }
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Criar um motion do zero"
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div ref={jan} tabIndex={-1} className={'trjan rotjan estjan pr-local' + (montando ? '' : ' inicio')} onClick={(e) => e.detail > 0 && soltarFoco()} onPointerUp={() => setTimeout(soltarFoco)}>
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d={IC.estudio} />
          </span>
          <div>
            <b>{montando ? nome || 'Seu motion' : 'Criar um motion do zero'}</b>
            <span>{montando ? 'Arraste, estique e gire no quadro. Dois cliques num texto para escrever.' : 'Comece por um modelo ou pelo quadro vazio. Depois você muda tudo: textos, cores, formas e movimento.'}</span>
          </div>
          {montando && (de === 'novo' || de === 'pedido') && (
            <button type="button" className="mebt estdenovo" title="Voltar aos modelos. O que você fez fica guardado" onClick={recomecar}>
              <Traco d={IC.modelos} />
              Modelos
            </button>
          )}
          <BotaoFechar aoClicar={fechar} />
        </header>
        {montando ? <Mesa /> : <Comeco />}
      </div>
      {saindo && <Saindo ficar={() => setSaindo(false)} />}
    </dialog>,
    document.body,
  )
}

/** Os atalhos: as setas movem, Delete apaga, Espaço toca, Ctrl+Z desfaz, Ctrl+C e Ctrl+V copiam e colam (também uma imagem ou um texto de outro lugar). */
function useTeclas(jan: { current: HTMLElement | null }, fechar: { current: () => void }) {
  useEffect(() => {
    const livre = () => !document.querySelector(ABERTOS) && !document.querySelector('.estsaindo')
    const campo = (e: Event) => (e.target as Element | null)?.closest?.('input,textarea,select,[contenteditable]') ?? null
    const tecla = (e: KeyboardEvent) => {
      if (!livre()) return
      const { d, sel, tocando } = useEstudio.getState()
      const em = campo(e)
      const ctrl = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      const minha = () => {
        e.preventDefault()
        e.stopPropagation()
      }
      if (k === 'escape') {
        minha()
        // primeiro sai do campo, depois solta o que está escolhido; só então fecha
        if (em) return jan.current?.focus({ preventScroll: true })
        if (d && sel.length) return escolher([])
        return fechar.current()
      }
      if (!d || (em && em.getAttribute('type') !== 'range')) return
      if (ctrl && k === 'z') return minha(), e.shiftKey ? refazer() : desfazer()
      if (ctrl && k === 'y') return minha(), refazer()
      if (ctrl && k === 'a') return minha(), escolherTudo()
      if (ctrl && k === 'd') return minha(), duplicarEscolhidas()
      if (ctrl || e.altKey) return
      if (k === ' ' && !(e.target as Element).closest('button')) return minha(), tocando ? pausarEstudio() : tocarEstudio()
      if (!sel.length || em) return
      if (k === 'delete' || k === 'backspace') return minha(), apagarEscolhidas()
      const p = e.shiftKey ? 10 : 1
      const passo = ({ arrowleft: [-p, 0], arrowright: [p, 0], arrowup: [0, -p], arrowdown: [0, p] } as Record<string, [number, number]>)[k]
      if (passo) return minha(), moverEscolhidas(...passo)
    }
    const copiar = (e: ClipboardEvent) => {
      const { sel } = useEstudio.getState()
      if (campo(e) || !sel.length || !livre()) return
      e.preventDefault()
      e.clipboardData?.setData('text/plain', MARCA)
      copiarEscolhidas()
      if (e.type === 'cut') apagarEscolhidas()
    }
    const cola = (e: ClipboardEvent) => {
      if (campo(e) || !useEstudio.getState().d || !livre()) return
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      const s = e.clipboardData?.getData('text/plain').trim() ?? ''
      if (!f && !s) return
      e.preventDefault()
      if (f) void porImagem(f)
      else if (s === MARCA) colar()
      else porTexto(s.slice(0, 300))
    }
    addEventListener('keydown', tecla, true)
    document.addEventListener('copy', copiar)
    document.addEventListener('cut', copiar)
    document.addEventListener('paste', cola)
    return () => {
      removeEventListener('keydown', tecla, true)
      document.removeEventListener('copy', copiar)
      document.removeEventListener('cut', copiar)
      document.removeEventListener('paste', cola)
    }
  }, [jan, fechar])
}

/** O que mudou num motion do vídeo (ou num template) ainda não foi aplicado: ela escolhe. */
function Saindo({ ficar }: { ficar: () => void }) {
  const doVideo = useEstudio((s) => s.de.k === 'motion')
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      ficar()
    }
    addEventListener('keydown', esc, true)
    return () => removeEventListener('keydown', esc, true)
  }, [ficar])
  return (
    <div className="estsaindo" role="alertdialog" aria-label="Sair sem aplicar?" onClick={(e) => e.target === e.currentTarget && ficar()}>
      <div className="trjan rotjan pjsaida pr-local">
        <b>{doVideo ? 'Aplicar o que você mudou?' : 'Salvar o que você mudou?'}</b>
        <p>{doVideo ? 'O motion do vídeo ainda está como era antes.' : 'O template ainda está como era antes.'}</p>
        <div>
          <button type="button" className="mebt cheio" onClick={() => (doVideo ? usarNoVideo() : guardarComoTemplate() ? fecharEstudio() : ficar())}>
            {doVideo ? 'Aplicar' : 'Salvar'}
          </button>
          <button type="button" className="mebt" onClick={() => fecharEstudio(true)}>
            Sair sem {doVideo ? 'aplicar' : 'salvar'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** O desenho na mesa: o que pôr, o quadro com as camadas e os controles. */
function Mesa() {
  const pe = useEstudio((s) => s.d!.pe)
  return (
    <>
      <div className="estcorpo">
        <Adicionar />
        <div className={'estmeio' + (pe ? ' pe' : '')}>
          <Palco />
          <Camadas />
          <Aviso />
        </div>
        <Ajustes />
      </div>
      <Pe />
      <MenuCamada />
    </>
  )
}

function Adicionar() {
  const logo = useMarca((s) => s.logo)
  const arquivo = useRef<HTMLInputElement>(null)
  return (
    <section className="estmais" aria-label="Pôr no quadro">
      <button type="button" onClick={() => porTexto()}>
        <Traco d={IC.texto} />
        Texto
      </button>
      <button type="button" title="Uma imagem do seu computador. Você também pode soltá-la no quadro ou colar com Ctrl+V" onClick={() => arquivo.current?.click()}>
        <Traco d={IC.imagem} />
        Imagem
      </button>
      {logo && (
        <button type="button" title="A logo da sua marca, das Configurações" onClick={porLogo}>
          <img src={logo} alt="" draggable={false} />
          Sua logo
        </button>
      )}
      <input
        ref={arquivo}
        type="file"
        accept={ACCEPT_MIDIAS}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void porImagem(f)
          e.target.value = ''
        }}
      />
      <div className="estformas" role="group" aria-label="Formas">
        {FORMAS.map(([q, n]) => (
          <button key={q} type="button" aria-label={n} title={n} onClick={() => porForma(q)}>
            <DesenhoForma qual={q} />
          </button>
        ))}
      </div>
    </section>
  )
}

/** O recado que passa embaixo do quadro. O de um problema fica até ela mudar alguma coisa. */
function Aviso() {
  const a = useEstudio((s) => s.aviso)
  useEffect(() => {
    if (!a || a.erro) return
    const t = setTimeout(() => useEstudio.setState((s) => (s.aviso === a ? { aviso: null } : s)), 5000)
    return () => clearTimeout(t)
  }, [a])
  if (!a) return null
  return (
    <p className={'estaviso' + (a.erro ? ' erro' : '')} role={a.erro ? 'alert' : 'status'}>
      <Traco d={a.erro ? 'M12 7.5v5.5M12 16.4v.2M12 3.8l8.6 15H3.4z' : IC_CERTO} />
      {a.txt}
      {a.galeria && (
        <button type="button" className="vzlink" onClick={verNosTemplates}>
          Ver
        </button>
      )}
    </p>
  )
}

// ---------- embaixo: para onde ele vai ----------
function Pe() {
  const de = useEstudio((s) => s.de.k)
  const d = useEstudio((s) => s.d)
  const salvo = useEstudio((s) => s.salvo)
  const kit = useEstudio((s) => s.kit)
  const nome = useEstudio((s) => s.nome)
  const vazio = !d?.camadas.length
  const igual = useMemo(() => guardadoComoEsta({ d, salvo }), [d, salvo])
  const guarda = (outro: boolean, rotulo: ReactNode, dica: string) => (
    <button type="button" className="mebt" disabled={vazio || (igual && !outro)} title={dica} onClick={() => guardarComoTemplate(outro)}>
      <Traco d={igual && !outro ? IC_CERTO : IC_GUARDA} />
      {rotulo}
    </button>
  )
  const usar = de === 'motion' ? 'Aplicar no vídeo' : de === 'pedido' ? 'Usar na fala marcada' : 'Usar no vídeo'
  return (
    <footer className="estpe">
      <label className="cwnome" title="O nome dele em Meus templates">
        <input type="text" maxLength={MAX_NOME} aria-label="Nome do template" placeholder="Dê um nome" value={nome} onChange={(e) => nomear(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        <Traco d={IC_LAPIS} />
      </label>
      {guarda(false, igual ? 'Guardado' : kit ? 'Atualizar o template' : 'Salvar como template', kit ? 'Os motions que ainda estão como ele era mudam junto' : 'Fica em Meus templates, para usar de novo com outros textos')}
      {kit && !igual && guarda(true, 'Salvar como novo', 'O de antes continua como está')}
      <ComZivoIA vazio={vazio} />
      <button type="button" className="vzgrad local" disabled={vazio} onClick={usarNoVideo}>
        <Traco d={IC_CERTO} />
        <span>{usar}</span>
      </button>
    </footer>
  )
}

/** O template completo, com todos os tipos, a partir do motion dela. */
function ComZivoIA({ vazio }: { vazio: boolean }) {
  const [aberto, setAberto] = useState(false)
  return (
    <span className="estia">
      <button type="button" className="mebt pr-api estiabt" disabled={vazio} aria-expanded={aberto} aria-haspopup="dialog" onClick={() => setAberto(!aberto)}>
        <IconeIA />
        Gerar template com Zivo IA
      </button>
      {aberto && !vazio && <PainelIA fechar={() => setAberto(false)} />}
    </span>
  )
}
function PainelIA({ fechar }: { fechar: () => void }) {
  const d = useEstudio((s) => s.d)!
  const nome = useEstudio((s) => s.nome)
  const ocupado = useMotion((s) => s.ocupado)
  const [livre, setLivre] = useState('')
  const [quantos, setQuantos] = useState<Quantos>(2)
  const est = useMemo(() => somar(custoDoDesenho({ d, nome, capa: '', livre, quantos })), [d, nome, livre, quantos])
  const ref = useRef<HTMLDivElement>(null)
  const fim = useRef(fechar)
  useEffect(() => {
    fim.current = fechar
  })
  useEffect(() => {
    const fora = (e: globalThis.PointerEvent) => !ref.current?.parentElement?.contains(e.target as Node) && fim.current()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      fim.current()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
    }
  }, [])
  const criar = () => {
    const n = numerar(d)
    void criarDoDesenho({ d: n, nome: nome.trim(), capa: capaDoDesenho(n), livre, quantos })
    // (o andamento e os criados aparecem em "Crie o template"; o que ela fez espera no rascunho)
    fecharEstudio()
    irCriar()
  }
  return (
    <div ref={ref} className="trpainel estiapainel pr-api" role="dialog" aria-label="Gerar template com Zivo IA">
      <div className="trtopo">
        <b>Um template completo a partir deste</b>
        <BotaoFechar aoClicar={fechar} />
      </div>
      <p>A Zivo IA cria os outros tipos (títulos, listas, números, momentos de impacto) com o visual do que você fez.</p>
      <label className="espede">
        <Traco d={IC_LAPIS} />
        <input type="text" maxLength={300} aria-label="O que mais ela precisa saber" placeholder="Quer pedir mais alguma coisa? (opcional)" value={livre} onChange={(e) => setLivre(e.target.value)} />
      </label>
      <Quantidade nome="Quantos" rotulo="Quantos templates" n={quantos} mudar={setQuantos} parado={ocupado} />
      <div className="vzacao">
        <BotaoIA pct={null} off={ocupado} aoClicar={criar}>
          Criar {quantos === 1 ? 'o template' : quantos + ' templates'}
        </BotaoIA>
        <CustoEstimado est={est} rotulo="Custo estimado" />
      </div>
    </div>
  )
}
