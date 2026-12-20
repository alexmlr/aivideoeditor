// Configurações → Geral (admin): título e descrição do site, ícone (favicon) e logomarca, com uma versão
// opcional para o tema escuro. As regras ficam no banco (site_config) e no bucket "marca".
import { useRef, useState, type FormEvent } from 'react'
import { DESCRICAO_MAX, enviarImagem, removerImagem, salvarTextos, TITULO_MAX, urlMarca, useSite, type Imagem } from '../../lib/site'

type Msg = { ok: boolean; texto: string } | null

function Envio({ tipo, rotulo, aceita, dica, fundo, ocupado, aoMudar }: {
  tipo: Imagem
  rotulo: string
  aceita: string
  dica: string
  fundo: 'claro' | 'escuro'
  ocupado: Imagem | 'textos' | null
  aoMudar: (tipo: Imagem, f: File | null) => void
}) {
  const atual = urlMarca(useSite()[tipo])
  const arquivo = useRef<HTMLInputElement>(null)
  return (
    <div className="geral-envio">
      <div className={`geral-amostra ${fundo}` + (tipo === 'favicon' ? ' icone' : '')}>
        {atual ? <img src={atual} alt={rotulo} /> : <span>{tipo === 'logo_escuro' ? 'Usa a logomarca principal' : 'Padrão do app'}</span>}
      </div>
      <div className="geral-envio-acoes">
        <b>{rotulo}</b>
        <p className="dica">{dica}</p>
        <input ref={arquivo} type="file" accept={aceita} hidden onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) aoMudar(tipo, f)
        }} />
        <div className="linha-botoes">
          <button className="primary" disabled={!!ocupado} onClick={() => arquivo.current?.click()}>
            {ocupado === tipo ? 'Enviando…' : atual ? 'Trocar' : 'Enviar'}
          </button>
          {atual && <button disabled={!!ocupado} onClick={() => aoMudar(tipo, null)}>Remover</button>}
        </div>
      </div>
    </div>
  )
}

export function Geral() {
  const site = useSite()
  const [titulo, setTitulo] = useState(site.titulo)
  const [descricao, setDescricao] = useState(site.descricao ?? '')
  const [ocupado, setOcupado] = useState<Imagem | 'textos' | null>(null)
  const [msg, setMsg] = useState<{ textos?: Msg; imagens?: Msg }>({})
  const mudou = titulo.trim() !== site.titulo || descricao.trim() !== (site.descricao ?? '')

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setMsg({})
    setOcupado('textos')
    try {
      await salvarTextos(titulo, descricao)
      setMsg({ textos: { ok: true, texto: 'Título e descrição salvos.' } })
    } catch (err) {
      setMsg({ textos: { ok: false, texto: (err as Error).message } })
    } finally {
      setOcupado(null)
    }
  }

  async function imagem(tipo: Imagem, f: File | null) {
    setMsg({})
    setOcupado(tipo)
    const nome = tipo === 'favicon' ? 'Ícone' : tipo === 'logo' ? 'Logomarca' : 'Logomarca do tema escuro'
    try {
      if (f) await enviarImagem(tipo, f)
      else await removerImagem(tipo)
      setMsg({ imagens: { ok: true, texto: `${nome} ${f ? 'atualizada' : 'removida'}.`.replace('Ícone atualizada', 'Ícone atualizado').replace('Ícone removida', 'Ícone removido') } })
    } catch (err) {
      setMsg({ imagens: { ok: false, texto: (err as Error).message } })
    } finally {
      setOcupado(null)
    }
  }

  const aviso = (m?: Msg) => m && <div className={'msg ' + (m.ok ? 'ok' : 'err')} role={m.ok ? 'status' : 'alert'}>{m.texto}</div>

  return (
    <div className="card conta pagina geral">
      <h1>Geral</h1>
      <p className="sub">Como o site aparece no navegador e a marca mostrada no menu, no login e no editor.</p>

      <section>
        <h2>Título e descrição</h2>
        <form className="geral-textos" onSubmit={salvar}>
          <label className="field">
            <span className="lab">Título do site</span>
            <input required value={titulo} maxLength={TITULO_MAX} onChange={(e) => setTitulo(e.target.value)} />
            <small className="dica">Aparece na aba do navegador. {titulo.length}/{TITULO_MAX}</small>
          </label>
          <label className="field">
            <span className="lab">Descrição</span>
            <textarea rows={3} value={descricao} maxLength={DESCRICAO_MAX} placeholder="Uma frase sobre o que o site faz" onChange={(e) => setDescricao(e.target.value)} />
            <small className="dica">Usada pelo Google no resultado da busca. {descricao.length}/{DESCRICAO_MAX}</small>
          </label>
          <div className="linha-botoes">
            <button type="submit" className="primary" disabled={!!ocupado || !mudou || !titulo.trim()}>{ocupado === 'textos' ? 'Salvando…' : 'Salvar'}</button>
          </div>
        </form>
        {aviso(msg.textos)}
      </section>

      <section>
        <h2>Ícone do site</h2>
        <Envio tipo="favicon" rotulo="Favicon" aceita="image/png" fundo="claro" ocupado={ocupado} aoMudar={imagem}
          dica="O ícone da aba do navegador. PNG quadrado, de preferência 512 × 512 px, até 1 MB." />
      </section>

      <section>
        <h2>Logomarca</h2>
        <p className="dica geral-explica">Substitui o ícone e o nome do app. Aparece com até 203 px de largura, sem deformar. Prefira uma imagem horizontal com fundo transparente.</p>
        <Envio tipo="logo" rotulo="Logomarca" aceita=".svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg" fundo="claro" ocupado={ocupado} aoMudar={imagem}
          dica="SVG, PNG ou JPG, até 1 MB. Vale para os dois temas se não houver a versão escura." />
        <Envio tipo="logo_escuro" rotulo="Logomarca para o tema escuro (opcional)" aceita=".svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg" fundo="escuro" ocupado={ocupado} aoMudar={imagem}
          dica="Use quando a logomarca principal some no fundo escuro, como uma versão com letras claras." />
        {aviso(msg.imagens)}
      </section>
    </div>
  )
}
