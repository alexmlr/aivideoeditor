// Aba Aberturas → Criar com Zivo IA → "Minha arte": a pessoa envia uma arte do projeto dela, e a Zivo IA cria a abertura (ou o encerramento) com as
// cores, as letras e os elementos gráficos de lá. A mesma dinâmica de "Crie o template": a referência, a direção (JanelaDirecaoArte.tsx), quantas
// criar, e as criadas numa janela (JanelaArtes.tsx). A lógica é a de criacaoArte.ts.
import { useMemo, useState } from 'react'
import { quantasDaArte } from '../core/arteAbertura'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { useArtes } from './artes'
import { BotaoIA } from './BotaoIA'
import { criarArtes, custoArte, pedirArte, podeCriarArte, useCriacaoArte, verArte } from './criacaoArte'
import { useCriacao } from './criacaoKit'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { Textos } from './IntroCampos'
import { escolhidaNaArte, JanelaDirecaoArte, partesDaDirecao } from './JanelaDirecaoArte'
import { LogoDaArte } from './LogoDaArte'
import { refDaLogo, useProcura } from './logosDasRefs'
import { MiniVinheta } from './MiniVinheta'
import { useMotion } from './motionEstado'
import { VOLTA_ARTE } from './OpcoesArte'
import { JaCriados, PecaDir, PecaIdeia, Quantidade, Referencias, useSoltar } from './PecasCriar'
import { Passo } from './PecasMeio'
import { emOutroModelo } from './vinhetas'
import './arteIA.css'

export function ArteIA({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const abre = lado === 'abre'
  const { dir, ideia, quantas, erro } = useCriacaoArte()
  const { refs, lendo, erroRef } = useCriacao()
  const procurando = useProcura((s) => s.n > 0)
  const logo = useMemo(() => refDaLogo(refs)?.logo?.logo ?? null, [refs])
  const { ocupado, fazendo, barra } = useMotion()
  const [direcao, setDirecao] = useState(false)
  const { solta, enviar, area } = useSoltar(ocupado)
  const pode = podeCriarArte(refs.length, ideia)
  const { titulo, sub } = v.modelo
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const est = useMemo(() => (pode ? somar(custoArte(lado)) : null), [pode, lado, refs, dir, ideia, quantas, titulo, sub])
  const pct = ocupado && fazendo === 'arte' && barra ? barra.pct : null
  const n = quantasDaArte(dir, !!logo) + (ideia.trim() ? 1 : 0)
  const [uma, varias] = abre ? ['a abertura', 'aberturas'] : ['o encerramento', 'encerramentos']
  const aviso = erroRef || erro
  return (
    <>
      <div className="merol mia ct arte pr-api" {...area}>
        <Referencias parado={ocupado} solta={solta} enviar={enviar} nome="A sua arte" convite={['Envie a sua logo ou uma arte', 'A logo, um post, uma capa, um cartaz do seu projeto']} pe={<LogoDaArte parado={ocupado} />} />
        <section className="cttextos" aria-label="O que está escrito">
          <Passo n={2}>O que está escrito</Passo>
          <div className="inttextos">
            <Textos lado={lado} v={v} />
          </div>
        </section>
        <section aria-label={abre ? 'A direção da abertura' : 'A direção do encerramento'}>
          <Passo n={3} nota={n ? (n === 1 ? '1 escolha' : n + ' escolhas') : 'Opcional'}>
            A direção
          </Passo>
          <div className="ctdir">
            {partesDaDirecao(!!logo).map((p) => (
              <PecaDir key={p.id} k={p.k} n={p.n} v={escolhidaNaArte(dir, p.id)} parado={ocupado} abrir={() => setDirecao(true)} />
            ))}
            <PecaIdeia
              valor={ideia}
              mudar={(x) => pedirArte({ ideia: x })}
              ajuda={'Conte como você imagina ' + uma + '. A Zivo IA lê isto junto com a sua arte.'}
              exemplo={'Ex.: ' + uma + ' de um canal de receitas. Quero os ingredientes caindo na tela e o título bem grande, com um clima alegre.'}
            />
          </div>
        </section>
        <Quantidade nome={abre ? 'Quantas criar' : 'Quantos criar'} rotulo={'Quant' + (abre ? 'as aberturas' : 'os encerramentos') + ' criar de uma vez'} n={quantas} mudar={(x) => pedirArte({ quantas: x })} parado={ocupado} />
        <Criadas lado={lado} base={v.modelo} />
      </div>
      <div className="vzacao intpe pr-api" title={pode ? 'Vão para a Zivo IA imagens pequenas da sua arte (de um vídeo, alguns momentos), o título e as suas escolhas.' : 'Envie uma arte ou conte a sua ideia'}>
        {aviso && (
          <p className="vzerro" role="alert">
            {aviso}
          </p>
        )}
        <BotaoIA pct={pct} off={!pode || ocupado || lendo > 0 || procurando} aoClicar={() => void criarArtes(lado)}>
          {pct != null ? 'Criando ' + (quantas > 1 ? (abre ? 'as ' : 'os ') + varias : uma) + '… ' + Math.round(pct * 100) + '%' : 'Criar ' + (quantas > 1 ? quantas + ' ' + varias : uma) + ' com Zivo IA'}
        </BotaoIA>
        {pct == null && <CustoEstimado est={est} rotulo="Custo estimado" />}
      </div>
      {direcao && <JanelaDirecaoArte base={v.modelo} abre={abre} logo={logo} fechar={() => setDirecao(false)} />}
    </>
  )
}

/** As que a IA já criou, à mão: cada uma abre a janela dela. */
function Criadas({ lado, base }: { lado: LadoVinheta; base: ModeloVinheta }) {
  const lista = useArtes((s) => s.lista)
  const novas = useCriacaoArte((s) => s.novas)
  const vistas = useMemo(() => lista.slice(0, 8).map((a) => ({ a, modelo: emOutroModelo(base, a.id, lado) })), [lista, base, lado])
  if (!vistas.length) return null
  return (
    <JaCriados n={lista.length} abrir={() => verArte(lista[0].id)}>
      {vistas.map(({ a, modelo }) => (
        <button key={a.id} type="button" title={a.kit.n + (a.kit.desc ? '\n' + a.kit.desc : '')} onClick={() => verArte(a.id)}>
          <MiniVinheta modelo={modelo} dur={VOLTA_ARTE} naGaleria />
          <b>{a.kit.n}</b>
          {novas.includes(a.id) && <em>Nova</em>}
        </button>
      ))}
    </JaCriados>
  )
}
