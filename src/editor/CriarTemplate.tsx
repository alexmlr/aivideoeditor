// Aba Motion Graphics → "Crie o template": a pessoa envia a referência visual dela (artes, fotos, vídeos), dá a direção que quiser e a Zivo IA
// cria templates de motion com aquela cara. As escolhas abrem numa janela (JanelaDirecao.tsx); o que a IA criou, em outra (JanelaCriacoes.tsx),
// onde ela guarda, exclui e pede variações.
import { useMemo, useState } from 'react'
import { escolhidoEm, PARTES_REF, quantasEscolhas, SECOES_DIR, type DirecaoKit, type SecaoDir } from '../core/direcaoKit'
import { BotaoIA } from './BotaoIA'
import { contarIdeia, criarTemplates, custoCriar, pedirQuantos, temDeOnde, useCriacao, useCriados, verCriado } from './criacaoKit'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { abrirEstudio } from './estudioEstado'
import { JanelaCriacoes } from './JanelaCriacoes'
import { aquecerEstilos, JanelaDirecao, type ParteDir } from './JanelaDirecao'
import { CapaKit } from './MiniMotion'
import { useMotion } from './motionEstado'
import { JaCriados, PecaDir, PecaIdeia, Quantidade, Referencias, useSoltar } from './PecasCriar'
import { Passo } from './PecasMeio'
import './criarTemplate.css'

/** O que ela pediu para copiar da referência. */
function oQueCopia({ copiar }: DirecaoKit): string {
  const ps = PARTES_REF.filter((p) => copiar.includes(p.id)).map((p) => p.n.toLowerCase())
  return !ps.length ? 'Copia tudo' : ps.length > 2 ? ps.length + ' partes' : 'Só ' + ps.join(' e ')
}

/** As partes da direção e, no fim, a ideia com as palavras dela. */
function Direcao({ parado, abrir }: { parado: boolean; abrir: (s: SecaoDir) => void }) {
  const dir = useCriacao((s) => s.dir)
  const ideia = useCriacao((s) => s.ideia)
  const n = quantasEscolhas(dir) + (ideia.trim() ? 1 : 0)
  return (
    <section aria-label="A direção do template">
      <Passo n={2} nota={n ? (n === 1 ? '1 escolha' : n + ' escolhas') : 'Opcional'}>
        A direção
      </Passo>
      <div className="ctdir" onPointerEnter={aquecerEstilos}>
        {SECOES_DIR.map((s) => (
          <PecaDir key={s.id} k={s.id} n={s.n} v={escolhidoEm(s.id, dir)} parado={parado} abrir={() => abrir(s.id)} />
        ))}
        <PecaIdeia
          valor={ideia}
          mudar={contarIdeia}
          ajuda="Conte como você imagina os motions. A Zivo IA lê isto junto com a referência e as suas escolhas."
          exemplo="Ex.: motions para um canal de culinária, com cara de caderno de receitas. Quero que os títulos pareçam escritos com giz e que os números sejam bem grandes."
        />
      </div>
    </section>
  )
}

/** Os que a IA já criou, à mão: cada um abre a janela dele. */
function Criacoes() {
  const criados = useCriados()
  if (!criados.length) return null
  return (
    <JaCriados n={criados.length} abrir={() => verCriado(criados[0].k.id)}>
      {criados.slice(0, 8).map(({ k, novo }) => (
        <button key={k.id} type="button" title={k.n + '\n' + k.desc} onClick={() => verCriado(k.id)}>
          <CapaKit kit={k} />
          <b>{k.n}</b>
          {novo && <em>Novo</em>}
        </button>
      ))}
    </JaCriados>
  )
}

export function CriarTemplate() {
  const s = useCriacao()
  const { ocupado, fazendo, barra } = useMotion()
  const [parte, setParte] = useState<ParteDir | null>(null)
  const { solta, enviar, area } = useSoltar(ocupado)
  const { dir, quantos, lendo } = s
  const erro = s.erroRef || s.erro
  const pode = temDeOnde(s)
  const est = useMemo(() => (pode ? somar(custoCriar(s)) : null), [pode, s])
  const pct = ocupado && fazendo === 'kit' && barra ? barra.pct : null
  const rotulo = pct != null ? 'Criando ' + (quantos > 1 ? 'os templates' : 'o template') + '… ' + Math.round(pct * 100) + '%' : 'Criar ' + (quantos > 1 ? quantos + ' templates' : 'o template') + ' com Zivo IA'
  return (
    <>
      <div className="merol mia ct pr-api" {...area}>
        <Referencias
          parado={ocupado}
          solta={solta}
          enviar={enviar}
          nome="A sua referência"
          convite={['Envie imagens ou vídeos', 'Com os elementos gráficos do seu projeto']}
          nota={oQueCopia(dir)}
          abrir={() => setParte('referencia')}
        />
        <Direcao parado={ocupado} abrir={setParte} />
        <Quantidade nome="Quantos criar" rotulo="Quantos templates criar de uma vez" n={quantos} mudar={pedirQuantos} parado={ocupado} />
        <Criacoes />
      </div>
      <footer className="miape pr-api">
        <div className="vzacao" title={pode ? 'Vão para a Zivo IA imagens pequenas da sua referência (de um vídeo, alguns momentos) e as suas escolhas.' : 'Envie uma referência ou escolha a direção'}>
          {erro && (
            <p className="vzerro" role="alert">
              {erro}
            </p>
          )}
          <BotaoIA pct={pct} off={!pode || ocupado || lendo > 0} aoClicar={() => void criarTemplates()}>
            {rotulo}
          </BotaoIA>
          {pct == null && (
            <div className="ctsob">
              <CustoEstimado est={est} rotulo="Custo estimado" />
              <button type="button" className="vzlink" title="Monte o motion do seu jeito, com textos, formas e imagens, sem usar a IA" onClick={() => void abrirEstudio()}>
                Ou crie do zero
              </button>
            </div>
          )}
        </div>
      </footer>
      {parte && <JanelaDirecao abrirEm={parte} fechar={() => setParte(null)} />}
      <JanelaCriacoes />
    </>
  )
}
