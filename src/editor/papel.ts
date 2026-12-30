// As mensagens dos serviços de IA conforme quem lê: só o administrador vê o nome do serviço e do motor.
import { MOTOR_IMAGEM } from './motoresIA'
import { souAdmin } from './quemVe'

const NOMES = ['Anthropic', 'Claude', 'ElevenLabs', 'Google', 'OpenRouter', 'OpenAI', 'Scribe', MOTOR_IMAGEM.nome]
const UM = '(?:' + NOMES.sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\wÀ-ú])'
const TEM = new RegExp('(?<![\\wÀ-ú])' + UM)
/** Só quem cuida das chaves resolve: a conta, a chave ou o plano do serviço. */
const CONTA = /chave|permiss|faturamento|administrador|o plano d|créditos d[ao] |saldo da conta|sem créditos/i
const TROCAS: [RegExp, string][] = [
  [new RegExp('(?<![\\wÀ-ú])[AO] ' + UM, 'g'), 'A Zivo IA'],
  [new RegExp('(?<![\\wÀ-ú])[ao] ' + UM, 'g'), 'a Zivo IA'],
  [new RegExp('(?<![\\wÀ-ú])(?:ao|à) ' + UM, 'g'), 'à Zivo IA'],
  [new RegExp('(?<![\\wÀ-ú])([dn]|pel)[ao] ' + UM, 'g'), '$1a Zivo IA'],
  [new RegExp('(?<![\\wÀ-ú])' + UM, 'g'), 'a Zivo IA'],
]
/** A mensagem de um serviço de IA para quem está vendo: fora do administrador, sem o nome do serviço nem do motor. */
export function semMarcas(txt: string): string {
  if (souAdmin() || !TEM.test(txt)) return txt
  if (CONTA.test(txt)) return 'Este recurso está fora do ar agora. Tente de novo mais tarde ou fale com o suporte.'
  return TROCAS.reduce((s, [de, para]) => s.replace(de, para), txt)
}
