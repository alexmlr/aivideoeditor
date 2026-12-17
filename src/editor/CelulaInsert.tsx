// Célula VÍDEO de uma fala, na etapa Inserts (vcell do protótipo): busca com as palavras selecionadas, o insert
// escolhido (miniatura e legenda), o termo da busca com "Buscar outra", e o menu para enviar do computador ou
// buscar no banco de vídeos / no YouTube (só Creative Commons).
import { useEffect, useRef, useState } from 'react'
import { insRange, selTexto, textoMantido, ytFmt, ytLerTempo, type HitPixabay, type HitYoutube } from '../core/inserts'
import type { Fala } from '../core/tipos'
import {
  buscarSelecao, buscarYoutubeSelecao, carregarPixabay, carregarYoutube, definirYtInicio, enviarArquivo, escolherBanco,
  hitAtual, limparSelecao, proximoVideo, removerInsert, termoEmCache, trocarTermo, verInsert, ytInicio, type Insert,
} from './buscaInserts'
import { ACCEPT_MIDIAS, converterMidia } from '../media/converter'
import { trechosAgora } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarTermoInsert, somar } from './estimativaIA'
import { previaAtual } from './previa'
import { sobreposicaoAtual } from './sobreposicao'

const msg = (t: string) => <span className="ytmsg">{t}</span>

/** Campo do termo: confirma ao sair do campo ou com Enter (como o change do protótipo). */
function CampoTermo({ uid, q, rotulo, botao }: { uid: number; q: string; rotulo: string; botao: string }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) ref.current.value = q
  }, [q])
  const confirmar = () => ref.current && trocarTermo(uid, ref.current.value)
  return (
    <div className="qrow">
      <input
        className="q"
        ref={ref}
        defaultValue={q}
        aria-label={rotulo}
        placeholder="O que procurar"
        onBlur={confirmar}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), confirmar())}
      />
      <button type="button" className="another" onClick={() => proximoVideo(uid)}>
        {botao}
      </button>
    </div>
  )
}

export function CelulaInsert({ it }: { it: Fala }) {
  const uid = it.uid!
  const v = (it.v || { kind: 'ap' }) as Insert
  const [menu, setMenu] = useState(false)
  const arqRef = useRef<HTMLInputElement>(null)
  const stx = selTexto(it)
  const admin = useEhAdmin()
  const custo = admin && stx && !termoEmCache(it) ? somar({ nome: 'Termo da busca (Claude)', usd: estimarTermoInsert(textoMantido(it).length) }) : null

  // busca pendente: o banco (Pixabay) ou o YouTube são consultados quando a célula mostra um termo ainda sem resultado
  useEffect(() => {
    if (v.kind === 'stock' && !v.preparando && !v.hits && !v.loading && v.q) carregarPixabay(uid)
    if (v.kind === 'yt' && !v.hits && !v.loading && v.q) carregarYoutube(uid)
  }, [uid, v.kind, v.q, v.hits, v.loading, v.preparando])

  let corpo = null
  if (v.kind === 'up') {
    corpo = (
      <>
        <div className="th" data-p onClick={() => verInsert(uid)}>
          {v.thumb ? <img alt="" src={v.thumb} /> : msg(v.isVideo && v.t === '--' ? 'Lendo o vídeo…' : 'Formato sem prévia no navegador')}
          {v.isVideo && v.thumb && <span className="badge">frame {v.t}</span>}
        </div>
        <div className="cap">{(v.isVideo ? 'Vídeo enviado' : 'Imagem enviada') + ' · ' + v.name}</div>
      </>
    )
  } else if (v.kind === 'stock') {
    const h = hitAtual<HitPixabay>(v)
    corpo = v.preparando ? (
      <>
        <div className="th" data-p>{msg('✦ A IA está montando a busca em inglês…')}</div>
        <div className="cap">Pixabay</div>
      </>
    ) : (
      <>
        {h ? (
          <>
            <div className="th" data-p onClick={() => verInsert(uid)}>
              <video muted playsInline preload="metadata" src={(h.tiny || h.small) + '#t=1'} />
            </div>
            <div className="cap" title={h.tags}>
              Pixabay · {h.tags} · {h.duration} s
            </div>
          </>
        ) : (
          <>
            <div className="th" data-p>
              {msg(!v.q ? 'Digite o que procurar e tecle Enter.' : v.loading || !v.hits ? 'Buscando no Pixabay…' : v.err ? v.err : 'Nada encontrado para "' + v.q + '"')}
            </div>
            <div className="cap">Pixabay{v.q ? ' · ' + v.q : ''}</div>
          </>
        )}
        {!v.semChave && <CampoTermo uid={uid} q={v.q || ''} rotulo="Termo de busca" botao="↻ Buscar outra" />}
        {(v.cena || v.aviso || v.qUsada) && (
          <div className="cap" style={{ marginTop: 4 }}>
            {v.cena ? '✦ ' + v.cena : ''}
            {v.qUsada ? ' · achado com "' + v.qUsada + '"' : ''}
            {v.aviso || ''}
          </div>
        )}
      </>
    )
  } else if (v.kind === 'yt') {
    corpo = <CelulaYoutube uid={uid} v={v} />
  }

  return (
    <>
      {stx && (
        <div className="selbusca">
          <div className="sq">
            Palavras selecionadas: <q>{stx}</q>
          </div>
          <div className="sbr">
            <button type="button" className="buscasel" onClick={() => (setMenu(false), buscarSelecao(uid))}>
              🔍 Buscar vídeo
            </button>
            <button type="button" className="buscayt" title="Busca no YouTube só vídeos Creative Commons (reuso permitido com crédito)" onClick={() => (setMenu(false), buscarYoutubeSelecao(uid))}>
              ▶ YouTube CC
            </button>
            <button type="button" className="limpasel" title="Limpar a seleção" onClick={() => limparSelecao(uid)}>
              Limpar
            </button>
          </div>
          <CustoEstimado est={custo} />
        </div>
      )}
      {corpo}
      {v.kind === 'ap' ? (
        <button type="button" className="addins tog" aria-expanded={menu} aria-label="Inserir imagem ou vídeo nesta fala" onClick={() => setMenu(!menu)}>
          <span className="pl" aria-hidden="true">
            +
          </span>
          <span>Inserir imagem ou vídeo</span>
        </button>
      ) : (
        <div className="insact">
          <button type="button" className="tog" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            Trocar
          </button>
          <button type="button" className="rem" onClick={() => (setMenu(false), removerInsert(uid))}>
            Remover
          </button>
        </div>
      )}
      {menu && (
        <div className="menu">
          <button type="button" onClick={() => (setMenu(false), arqRef.current!.click())}>
            Enviar do computador
          </button>
          <button type="button" onClick={() => (setMenu(false), escolherBanco(uid, 'stock'))}>
            Buscar no banco de vídeos (Pixabay)
          </button>
          <button type="button" onClick={() => (setMenu(false), escolherBanco(uid, 'yt'))}>
            Buscar no YouTube (só Creative Commons)
          </button>
        </div>
      )}
      <input
        ref={arqRef}
        type="file"
        accept={ACCEPT_MIDIAS}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f)
            converterMidia(f)
              .then((c) => enviarArquivo(uid, c.arquivo))
              .catch((er) => alert('Não deu para usar "' + f.name + '": ' + (er as Error).message))
        }}
      />
    </>
  )
}

function CelulaYoutube({ uid, v }: { uid: number; v: Insert }) {
  const h = hitAtual<HitYoutube>(v)
  const ini = ytInicio(v)
  const iniRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (iniRef.current && document.activeElement !== iniRef.current) iniRef.current.value = ytFmt(ini)
  }, [ini, h?.id])
  const confirmaIni = () => {
    const s = ytLerTempo(iniRef.current?.value)
    if (s == null || !h) return
    definirYtInicio(uid, s)
  }
  const n = v.hits?.length || 0
  return (
    <>
      {v.semChave ? (
        <>
          <div className="th" data-p>{msg(v.err || 'Sem a chave da YouTube Data API.')}</div>
          <div className="cap">YouTube · Creative Commons</div>
        </>
      ) : h ? (
        <>
          <div className="th" data-p onClick={() => verInsert(uid)}>
            <img alt="" src={h.thumb} />
            <span className="badge">{ytFmt(h.dur)}</span>
            <span className="ytcc">CC BY</span>
          </div>
          <div className="cap" title={h.titulo + ' — ' + h.canal}>
            YouTube CC · {h.titulo} · <b>{h.canal}</b>
          </div>
        </>
      ) : (
        <>
          <div className="th" data-p>
            {msg(
              !v.q
                ? 'Digite o que procurar e tecle Enter.'
                : v.loading || !v.hits
                  ? 'Buscando no YouTube (só Creative Commons)…'
                  : v.err
                    ? v.err
                    : 'Nenhum vídeo Creative Commons para "' + v.q + '". Tente outras palavras.',
            )}
          </div>
          <div className="cap">YouTube CC{v.q ? ' · ' + v.q : ''}</div>
        </>
      )}
      {!v.semChave && (
        <>
          <CampoTermo uid={uid} q={v.q || ''} rotulo="Busca no YouTube" botao="↻ Outro" />
          {h && (
            <>
              <div className="ytini">
                <label>
                  Começa em{' '}
                  <input
                    className="yi"
                    ref={iniRef}
                    defaultValue={ytFmt(ini)}
                    aria-label="Início do trecho no vídeo do YouTube (minutos:segundos)"
                    onBlur={confirmaIni}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), confirmaIni())}
                  />
                </label>
                <button
                  type="button"
                  className="yagora"
                  title="Usa o ponto em que o vídeo do YouTube está no preview"
                  onClick={() => {
                    // o player mostra o trecho a partir do início atual: o ponto que está na tela vira o novo início
                    const agora = sobreposicaoAtual.s?.ytAgora()
                    if (agora == null) return
                    definirYtInicio(uid, agora - deslocamento(uid))
                  }}
                >
                  usar ponto do preview
                </button>
                <a href={'https://www.youtube.com/watch?v=' + encodeURIComponent(h.id) + '&t=' + Math.round(ini) + 's'} target="_blank" rel="noopener noreferrer">
                  abrir no YouTube ↗
                </a>
              </div>
              <div className="cap">
                {n > 1 ? ((v.idx || 0) % n) + 1 + ' de ' + n + ' · ' : ''}
                {v.semPt ? 'sem resultados em português · ' : ''}crédito ao autor vai junto no export
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}

/** Quanto do trecho do insert já passou na agulha. */
function deslocamento(uid: number): number {
  const { items, fontes, fps } = trechosAgora()
  const it = items.find((x) => x.uid === uid) as Fala | undefined
  const p = previaAtual.p
  const rg = it ? insRange(it, fontes, fps) : null
  if (!rg || !p) return 0
  return Math.max(0, p.currentTime - rg[0])
}
