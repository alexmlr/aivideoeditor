// Como a pessoa liga a IA dela ao Zivo, em cada programa (a janela Conexões). Quem faz a ligação é a ponte, um arquivo só, na pasta /conexao deste
// site (scripts/gerar-conexao.mjs): a extensão do Claude para computador já traz tudo; os outros programas rodam o pacote pelo Node.js.
import { PONTE } from '../core/ponte'
import { mudarConexao, type Programa } from './conexaoEstado'
import { baixarArquivo } from './downloads'

/** (numa prévia da Vercel, a ponte não aceitaria a página: o endereço é sempre um dos que ela conhece) */
const site = () => (PONTE.sites.includes(location.origin) ? location.origin : PONTE.sites[0])
/** A versão vai no endereço: o npx guarda o que já baixou pelo endereço e não procura outro. */
const pacote = () => site() + '/conexao/zivo-mcp.tgz?v=' + PONTE.versao
const roda = () => ({ command: 'npx', args: ['-y', pacote()] })

/** O comando que instala no Claude Code. */
export const comandoCode = () => 'claude mcp add --transport stdio --scope user zivo -- npx -y "' + pacote() + '"'
/** Para usar direto do terminal, sem IA nenhuma no meio. */
export const comandoTerminal = () => 'npx -y "' + pacote() + '" ajuda'
/** O que os outros programas pedem no arquivo de configuração deles. */
export const ajusteMcp = () => JSON.stringify({ mcpServers: { zivo: roda() } }, null, 2)
/** Os endereços que abrem o programa já na tela de instalar. */
export const linkCursor = () => 'cursor://anysphere.cursor-deeplink/mcp/install?name=zivo&config=' + encodeURIComponent(btoa(JSON.stringify(roda())))
export const linkVscode = () => 'vscode:mcp/install?' + encodeURIComponent(JSON.stringify({ name: 'zivo', ...roda() }))

/** Baixa a extensão do Claude para computador. */
export async function baixarExtensao() {
  const r = await fetch('/conexao/zivo.mcpb')
  // (um endereço que não existe devolve a página do app)
  if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error('A extensão não está neste endereço agora. Tente de novo em um minuto.')
  baixarArquivo(await r.blob(), 'zivo.mcpb')
}

/** A pessoa começou a instalar: a página já fica esperando a IA dela. */
export const esperar = (programa: Programa) => mudarConexao({ programa, ligada: true })

/** Pedidos que funcionam bem, para começar. */
export const PEDIDOS = [
  { k: 'etCortes', txt: 'Corte as repetições e os erros de fala' },
  { k: 'motions', txt: 'Ponha motions nos pontos mais fortes do vídeo' },
  { k: 'textos', txt: 'Escreva título, descrição e capítulos para o YouTube' },
  { k: 'idiomas', txt: 'Traduza as legendas para inglês e espanhol' },
  { k: 'abertura', txt: 'Crie uma abertura com o título do vídeo' },
  { k: 'ritmo', txt: 'Acelere 10% os trechos em que eu falo devagar' },
] as const
