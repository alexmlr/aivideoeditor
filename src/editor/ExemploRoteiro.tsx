// O desenho parado que explica o roteiro: o texto todo, só os tópicos ou umas anotações entram, a Zivo IA lê, e sai o parecer, com os mesmos assuntos da
// lista. Fica em cima da caixa de colar, no Upload e na Decupagem. Na coluna estreita, só a lista e o parecer (exemploRoteiro.css).
import { IconeIA } from './IconeIA'
import { Sinal } from './SinalAssunto'
import './exemploRoteiro.css'

export function ExemploRoteiro() {
  return (
    <div className="exrot" role="img" aria-label="Mande o texto todo, só os tópicos ou anotações: a Zivo IA lê e diz quais assuntos foram falados e qual faltou.">
      <div className="exin" aria-hidden="true">
        <span className="exf texto">
          <i>{[92, 100, 84, 97, 100, 58].map((w, k) => <u key={k} style={{ width: w + '%' }} />)}</i>
          <small>O texto todo</small>
        </span>
        <span className="exf topicos">
          <i>
            <b>O que é</b>
            <b>Preço</b>
            <b>Garantia</b>
          </i>
          <small>Só os tópicos</small>
        </span>
        <span className="exf notas">
          <i>
            <svg viewBox="0 0 60 60">
              <path d="M8 15c3-5 5-5 6 0s3 4 5-1 4-4 5 1 4 3 6-1 4-3 5 1 3 2 5-1M9 43c2-5 5-5 6 0s4 4 6-1 4-3 5 1 3 3 5 0M37 42h13M44.500 36.500L50.500 42l-6 5.500" />
              <path d="M8 24.500c12-2.500 24-2.500 38-1" opacity=".55" />
            </svg>
          </i>
          <small>Anotações</small>
        </span>
        <span className="exia">
          <IconeIA />
        </span>
        <span className="exf sai">
          <i>
            <b><Sinal st="falou" />O que é</b>
            <b><Sinal st="falou" />Preço</b>
            <b className="falta"><Sinal st="faltou" />Garantia<em>faltou</em></b>
          </i>
          <small>O parecer</small>
        </span>
      </div>
    </div>
  )
}
