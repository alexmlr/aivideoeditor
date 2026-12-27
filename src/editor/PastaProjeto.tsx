// Finalização → 2. Pasta do projeto: onde tudo é gravado. O navegador não diz onde a pasta fica no computador; o XML precisa do
// caminho, então ele vem preenchido quando dá para saber (exportar/pasta.ts) e pode ser corrigido aqui.
import { conferirCaminho, limparCaminho, salvarCaminho, type CaminhoAchado } from '../exportar/pasta'
import { Traco } from './ControleVoz'
import { Pasta } from './Pasta'

const IC_PASTA = 'M5.5 5.5h4.2l2.2 2.5h6.6A2.5 2.5 0 0 1 21 10.5v6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5V8a2.5 2.5 0 0 1 2.5-2.5zM3 11h18'
const IC_TROCAR = 'M4 8.5h13.5M14 5l3.5 3.5L14 12M20 15.5H6.5M10 12l-3.5 3.5L10 19'
const CERTO = 'M6 12.5l4 4 8-9'
const ATENCAO = 'M12 7v6M12 16.8v.2'

interface Props {
  pasta: FileSystemDirectoryHandle | null
  caminho: string
  /** De onde veio o caminho: preenchido pelo app (certo ou só sugerido) ou digitado ('') */
  como: CaminhoAchado['como']
  /** O XML vai sair: só ele usa o caminho. */
  comXml: boolean
  parado: boolean
  escolher: () => void
  mudarCaminho: (c: string) => void
}

export function PastaProjeto({ pasta, caminho, como, comXml, parado, escolher, mudarCaminho }: Props) {
  const problema = pasta && caminho ? conferirCaminho(limparCaminho(caminho), pasta.name) : ''
  const nota: { tipo: string; txt: string } = problema
    ? { tipo: 'erro', txt: problema }
    : como === 'certo'
      ? { tipo: 'ok', txt: 'Caminho preenchido automaticamente' }
      : como === 'sugerido'
        ? { tipo: 'atencao', txt: 'Sugerido pela última pasta usada: confira se é este mesmo antes de exportar.' }
        : caminho
          ? { tipo: 'ok', txt: 'Guardado: esta pasta e as que estão dentro dela já vêm preenchidas da próxima vez.' }
          : { tipo: 'atencao', txt: 'O navegador não informa onde a pasta fica. No Explorer, abra a pasta, clique na barra de endereço, copie e cole aqui (só na primeira vez).' }
  return (
    <section className="bloco exppasta pr-local" aria-label="Pasta do projeto">
      <header className="blcab">
        <span className="blic" data-n="2" aria-hidden="true">
          <Traco d={IC_PASTA} />
        </span>
        <div>
          <b>Pasta do projeto</b>
          <small>{pasta ? 'Tudo é gravado nela' : 'Onde tudo vai ser gravado'}</small>
        </div>
        {pasta && (
          <button type="button" className="mebt" onClick={escolher} disabled={parado}>
            <Traco d={IC_TROCAR} />
            Trocar pasta
          </button>
        )}
      </header>
      {pasta ? (
        <>
          <div className="expnome">
            <Pasta />
            <div>
              <b title={pasta.name}>{pasta.name}</b>
              {comXml ? (
                <input
                  type="text"
                  aria-label="Caminho desta pasta no computador"
                  title="Caminho desta pasta no computador"
                  value={caminho}
                  placeholder={'Ex.: C:\\Users\\voce\\Videos\\' + pasta.name}
                  spellCheck={false}
                  disabled={parado}
                  onChange={(e) => {
                    mudarCaminho(e.target.value)
                    const c = limparCaminho(e.target.value)
                    if (!conferirCaminho(c, pasta.name)) void salvarCaminho(pasta, c)
                  }}
                />
              ) : (
                <small>O MP4 vai direto para ela</small>
              )}
            </div>
          </div>
          {comXml && (
            <p className={'expnota ' + nota.tipo}>
              <Traco d={nota.tipo === 'ok' ? CERTO : ATENCAO} />
              {nota.txt}
            </p>
          )}
        </>
      ) : (
        <button type="button" className="expescolhe" onClick={escolher} disabled={parado}>
          <Pasta />
          <span>
            <b>Escolher a pasta</b>
            <small>A mesma do vídeo original, de preferência</small>
          </span>
        </button>
      )}
      <p className="expdica">
        Deixe o vídeo original nesta pasta (ou numa subpasta): o XML já abre com ele ligado. O que o editor cria vai para{' '}
        <b>inserts</b>, <b>motion</b>, <b>legendas</b> e <b>abertura</b>.
      </p>
    </section>
  )
}
