// Finalização, no cartão de exportar: o que foi gravado e o que faltou achar.
import { useState, type CSSProperties, type ReactNode } from 'react'
import type { ResultadoExportacao as Resultado } from '../exportar/exportar'
import { apagarLegendas, type LegendasAntigas } from '../exportar/legendaMov'
import { assistir, IconeArquivo } from './BandejaDownloads'
import { Traco } from './ControleVoz'
import { fmtPeso } from './formato'
import { idiomaDe } from './legendasIdiomas'

const CERTO = 'M6 12.5l4 4 8-9'
const ATENCAO = 'M12 7v6M12 16.8v.2'
const TOCAR = 'M8.5 5.8v12.4L18.5 12z'
const n = (q: number, um: string, varios: string) => q + ' ' + (q === 1 ? um : varios)

function Arquivo({ k, nome, grande, acao, children }: { k: number; nome: string; grande?: boolean; acao?: ReactNode; children: ReactNode }) {
  return (
    <li className={grande ? 'grande' : undefined} style={{ '--k': k } as CSSProperties}>
      <IconeArquivo nome={nome} />
      <div>
        <b title={nome}>{nome}</b>
        <small>{children}</small>
      </div>
      {acao}
    </li>
  )
}

/** Um recado de uma linha. */
const Nota = ({ tipo = 'atencao', children }: { tipo?: string; children: ReactNode }) => (
  <p className={'expnota ' + tipo}>
    <Traco d={tipo === 'ok' ? CERTO : ATENCAO} />
    <span>{children}</span>
  </p>
)

/** As legendas das exportações anteriores ficam na pasta: um projeto já aberto no Premiere pode usar o arquivo. Apagar é da pessoa. */
function Antigas({ antigas, pasta }: { antigas: LegendasAntigas; pasta: FileSystemDirectoryHandle }) {
  const [passo, setPasso] = useState<'' | 'confirma' | 'feito'>('')
  const q = antigas.nomes.length
  const varias = q > 1
  if (passo === 'feito') return <Nota tipo="ok">{varias ? 'Versões anteriores apagadas' : 'Versão anterior apagada'}: {fmtPeso(antigas.bytes)} livres.</Nota>
  return (
    <Nota tipo="">
      {passo ? (
        <>
          Se um projeto do Premiere ou do DaVinci já usa {varias ? 'esses arquivos' : 'esse arquivo'}, a legenda some dele. Apagar de vez?{' '}
          <button type="button" className="vzlink" onClick={() => void apagarLegendas(pasta, antigas.nomes).then(() => setPasso('feito'))}>
            Apagar
          </button>{' '}
          <button type="button" className="vzlink" onClick={() => setPasso('')}>
            Manter
          </button>
        </>
      ) : (
        <>
          {varias ? q + ' versões anteriores das legendas continuam' : 'Uma versão anterior das legendas continua'} na pasta ({fmtPeso(antigas.bytes)}).{' '}
          <button type="button" className="vzlink" onClick={() => setPasso('confirma')}>
            Apagar
          </button>
        </>
      )}
    </Nota>
  )
}

export function ResultadoExportacao({ r, pasta, deNovo }: { r: Resultado; pasta: FileSystemDirectoryHandle | null; deNovo: () => void }) {
  const [sumidos, setSumidos] = useState<string[]>([])
  const dentro = [n(r.nCortes, 'corte', 'cortes'), r.vinhetas.includes('abre') && 'a abertura', r.vinhetas.includes('fecha') && 'o encerramento', r.nInserts && n(r.nInserts, 'mídia', 'mídias'), r.nMotions && n(r.nMotions, 'motion', 'motions'), r.nSons && n(r.nSons, 'efeito sonoro', 'efeitos sonoros'), r.trilha && 'a trilha']
  const movs = r.projetos.flatMap((p) => p.legendas ?? [])
  let k = 0
  return (
    <div className="exfim">
      <div className="exrol">
        <ul className="exarqs">
          {r.videos.map((v) => (
            <Arquivo
              key={v.nome}
              k={k++}
              nome={v.nome}
              grande
              acao={
                !sumidos.includes(v.nome) && (
                  <button type="button" className="mebt cheio" onClick={() => void assistir(v).then((ok) => !ok && setSumidos((x) => [...x, v.nome]))}>
                    <Traco d={TOCAR} />
                    Assistir
                  </button>
                )
              }
            >
              {sumidos.includes(v.nome) ? 'O arquivo não está mais onde foi gravado' : [v.voz && 'Em ' + idiomaDe(v.voz).n.toLowerCase(), v.comLegendas && (v.voz ? 'com' : 'Com') + ' as legendas', fmtPeso(v.bytes)].filter(Boolean).join(' · ')}
            </Arquivo>
          ))}
          {r.projetos.map((p, i) => (
            <Arquivo key={p.nome} k={k++} nome={p.nome} grande={!r.videos.length && !i}>
              {/* (o que há dentro é igual em todos: só o primeiro conta) */}
              {[p.voz && 'Em ' + idiomaDe(p.voz).n.toLowerCase() + ', com a voz dublada', ...(i ? [] : [...dentro, p.legendas && 'as legendas'])].filter(Boolean).join(' · ')}
            </Arquivo>
          ))}
          {movs.length > 0 && (
            <Arquivo k={k++} nome={'legendas/' + movs[0].nome}>
              {movs.length > 1
                ? 'E mais ' + (movs.length - 1) + ', transparentes (' + fmtPeso(movs.reduce((a, x) => a + x.bytes, 0)) + '): em cada projeto, já estão por cima do vídeo'
                : 'Transparente (' + fmtPeso(movs[0].bytes) + '): no projeto, já está por cima do vídeo'}
            </Arquivo>
          )}
          {r.textos.length > 0 && (
            <Arquivo k={k++} nome={r.textos[0]}>
              {r.textos.length > 1 ? 'E mais ' + n(r.textos.length - 1, 'arquivo', 'arquivos') + ' de legenda' : 'A legenda, no tempo do vídeo'}
              {r.projetos.length > 0 && ': arraste o .srt para o começo da linha do tempo'}
            </Arquivo>
          )}
        </ul>
        {r.projetos.length > 0 && <Nota tipo="ok">Uma cópia {r.projetos.length > 1 ? 'de cada' : 'do'} XML foi para os Downloads. No Premiere ou no DaVinci, é só importar.</Nota>}
        {r.antigas && pasta && <Antigas antigas={r.antigas} pasta={pasta} />}
        {r.offline.length > 0 && (
          <Nota>
            Não achei na pasta: <b>{r.offline.join(', ')}</b>. Coloque o arquivo na pasta do projeto e exporte de novo, ou clique em "Localizar" quando o Premiere pedir.
          </Nota>
        )}
        {r.avisos.map((a) => (
          <Nota key={a}>{a[0].toUpperCase() + a.slice(1)}.</Nota>
        ))}
      </div>
      <footer>
        <button type="button" className="mebt" onClick={deNovo}>
          Exportar de novo
        </button>
      </footer>
    </div>
  )
}
