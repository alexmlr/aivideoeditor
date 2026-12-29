// Finalização, "Prepare a publicação": o que a Zivo IA faz com o vídeo pronto (a miniatura, os vídeos curtos, os textos e os outros idiomas).
// Cada cartão mostra um exemplo ou, quando já existe, o que foi feito, e abre a janela na aba dele (JanelaPublicar.tsx).
import type { ReactNode } from 'react'
import { tempoCapitulo } from '../core/publicar'
import { useTrechos } from './agora'
import { abrirPublicar, type AbaPublicar } from './abaPublicar'
import { AmostraCapa } from './AmostraCapa'
import { Bandeira } from './Bandeira'
import { useClipes } from './clipes'
import { Traco } from './ControleVoz'
import { useDublagens } from './dubEstado'
import { useDublar } from './dublagem'
import { IconeIA } from './IconeIA'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { idiomaDe, useTraducoes } from './legendasIdiomas'
import { useLegIA } from './legendasIA'
import { useMiniaturas } from './miniatura'
import { usePosters } from './postersClipes'
import { capitulosAgora, usePublicar } from './publicar'
import { useQuadrosDaFonte } from './quadrosFonte'
import './paraPublicar.css'

const CERTO = 'M6 12.5l4 4 8-9'
const plural = (n: number, um: string, varios: string) => n + ' ' + (n === 1 ? um : varios)

function Cartao({ aba, ico, nome, diz, pct, feito, children }: { aba: AbaPublicar; ico: IdVidro; nome: string; diz: string; pct: number | null; feito: string; children: ReactNode }) {
  return (
    <button type="button" className={'pb' + aba + (pct != null ? ' indo' : '')} aria-haspopup="dialog" onClick={() => abrirPublicar(aba)}>
      {pct != null && <i className="vzenche" style={{ width: pct * 100 + '%' }} aria-hidden="true" />}
      {/* (só na tela baixa, em que o desenho da direita não cabe) */}
      <i className="pbico" aria-hidden="true">
        <IconeVidro k={ico} />
      </i>
      <span className="pubtxt">
        <b>{nome}</b>
        {pct != null ? (
          <small role="status">{Math.round(pct * 100)}%</small>
        ) : feito ? (
          <small className="feito">
            <Traco d={CERTO} />
            <span>{feito}</span>
          </small>
        ) : (
          <small>{diz}</small>
        )}
      </span>
      <span className="pbarte" aria-hidden="true">
        {children}
      </span>
    </button>
  )
}

function Capas() {
  const { lista, indo } = useMiniaturas()
  return (
    <Cartao aba="miniatura" ico="capa" nome="Miniatura" diz="A capa que dá vontade de clicar" pct={indo?.pct ?? null} feito={lista.length ? plural(lista.length, 'pronta', 'prontas') : ''}>
      {lista.length
        ? lista.slice(0, 3).map((m) => <img key={m.id} src={m.url} alt="" className={m.formato === '9:16' ? 'em-pe' : undefined} />)
        : (['impacto', 'dramatico', 'limpo'] as const).map((id) => <AmostraCapa key={id} id={id} />)}
    </Cartao>
  )
}

function Cortes() {
  const { lista, indo } = useClipes()
  const { fontes } = useTrechos()
  const quadros = useQuadrosDaFonte(fontes[0])
  const posters = usePosters(lista.slice(0, 3))
  // (o do meio na frente)
  const fotos = lista.length ? posters : [quadros[2], quadros[0], quadros[4]].map((q) => q?.src)
  return (
    <Cartao aba="cortes" ico="redes" nome="Reels e Shorts" diz="Os melhores momentos, em pé" pct={indo} feito={lista.length ? plural(lista.length, 'momento', 'momentos') : ''}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ backgroundImage: fotos[i] ? `url("${fotos[i]}")` : undefined }} />
      ))}
    </Cartao>
  )
}

function Textos() {
  const { r, indo } = usePublicar()
  // (os capítulos acompanham os cortes)
  useTrechos()
  const caps = r ? capitulosAgora(r).slice(0, 3) : []
  return (
    <Cartao aba="textos" ico="textos" nome="Títulos e capítulos" diz="A partir do que você falou" pct={indo} feito={r ? r.titulos[r.sel] : ''}>
      <span>
        <i />
        <i />
        {(caps.length ? caps.map((c) => ({ x: tempoCapitulo(c.x), n: c.titulo })) : [{ x: '0:00' }, { x: '1:24' }, { x: '3:10' }]).map((c) => (
          <em key={c.x}>
            <b>{c.x}</b>
            {'n' in c && c.n ? c.n : <i />}
          </em>
        ))}
      </span>
    </Cartao>
  )
}

function Idiomas() {
  const trads = useTraducoes((s) => s.lista)
  const dubs = useDublagens((s) => s.lista)
  const dub = useDublar((s) => s.indo)
  const leg = useLegIA((s) => (s.indo?.fn === 'traduzir' ? s.indo.pct : null))
  const ids = [...new Set([...dubs.map((d) => d.id), ...trads.map((t) => t.id)])]
  const nomes = ids.map((id) => idiomaDe(id).n)
  return (
    <Cartao aba="idiomas" ico="idiomas" nome="Outros idiomas" diz="Legenda e voz dublada" pct={dub ? dub.pct : leg} feito={nomes.length > 2 ? nomes[0] + ' e mais ' + (nomes.length - 1) : nomes.join(' e ')}>
      {(ids.length ? ids : ['en', 'es', 'fr', 'ja', 'de']).slice(0, 5).map((id) => (
        <Bandeira key={id} id={id} />
      ))}
    </Cartao>
  )
}

export function ParaPublicar() {
  return (
    <section className="expub pr-api" aria-label="Prepare a publicação">
      <h2>
        <IconeIA />
        Prepare a publicação
      </h2>
      <div className="pbcartoes">
        <Capas />
        <Cortes />
        <Textos />
        <Idiomas />
      </div>
    </section>
  )
}
