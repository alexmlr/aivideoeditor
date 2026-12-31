// O alto de uma tela de escolha: a pergunta em destaque, o que ela muda no vídeo e as saídas que valem no lugar dos cartões ("A Zivo IA escolhe",
// "Sem música"). Questao = com um ícone. QuestaoExemplo = com um exemplo grande do Zivo (exemplos.ts).
import { useEffect, type ReactNode } from 'react'
import { Cena, useQuadros } from './Cena'
import { Traco } from './ControleVoz'
import type { Exemplo } from './exemplos'
import { IconeVidro, type IdVidro } from './IconesVidro'

interface Props {
  antes?: ReactNode
  acima?: string
  pergunta: string
  explica?: string
  children?: ReactNode
}
const IC_ABAIXO = 'M12 5v13M6.5 12.5L12 18l5.5-5.5'
export function Questao({ antes, acima, pergunta, explica, ico, children }: Props & { ico: IdVidro }) {
  return (
    <header className="qst">
      {antes}
      <IconeVidro k={ico} />
      <div>
        {acima && <small>{acima}</small>}
        <h3>{pergunta}</h3>
        {explica && <p title={explica}>{explica}</p>}
      </div>
      {children && <div className="qstdir">{children}</div>}
    </header>
  )
}

/** qual = de que é o exemplo. abaixo = o texto manda escolher nos cartões de baixo, e uma seta mostra onde. */
export function QuestaoExemplo({ antes, acima, pergunta, explica, exemplo, qual, abaixo, children }: Props & { exemplo: Exemplo; qual: string; abaixo?: boolean }) {
  const { cena } = exemplo
  const [q, ir] = useQuadros(cena, 1800)
  // (outro exemplo começa do começo)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => ir(0), [cena])
  return (
    <header className="qst qstg">
      {antes}
      <Cena key={qual} c={cena} q={q} />
      <div>
        {acima && <small>{acima}</small>}
        <h3 className={pergunta.length > 26 ? 'longa' : undefined}>{pergunta}</h3>
        {explica && (
          <p className={abaixo ? 'abaixo' : undefined}>
            {abaixo && <Traco d={IC_ABAIXO} />}
            <span>{explica}</span>
          </p>
        )}
        {children && <div className="qstdir">{children}</div>}
      </div>
    </header>
  )
}
