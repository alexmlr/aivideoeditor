// O que as pessoas (fora os administradores) leem quando um serviço de IA responde com erro.
import { afterEach, describe, expect, it } from 'vitest'
import { semMarcas } from './papel'
import { marcarAdmin } from './quemVe'

afterEach(() => marcarAdmin(false))
const FORA = 'Este recurso está fora do ar agora. Tente de novo mais tarde ou fale com o suporte.'

describe('semMarcas', () => {
  it('tira o nome do serviço e do motor', () => {
    expect(semMarcas('A Anthropic está com muitos pedidos agora (limite de uso). Tente de novo em alguns minutos.')).toBe('A IA está com muitos pedidos agora (limite de uso). Tente de novo em alguns minutos.')
    expect(semMarcas('O filtro de segurança do Nano Banana 3 barrou o pedido (conteúdo sensível).')).toBe('O filtro de segurança da IA barrou o pedido (conteúdo sensível).')
    expect(semMarcas('O Kling 3.0 Turbo não conseguiu gerar (tempo esgotado).')).toBe('A IA não conseguiu gerar (tempo esgotado).')
    expect(semMarcas('Não deu para enviar o quadro ao Higgsfield (500).')).toBe('Não deu para enviar o quadro à IA (500).')
    expect(semMarcas('Este motor do Higgsfield está indisponível agora. Tente outro ou tente de novo daqui a pouco.')).toBe('A IA está indisponível agora. Tente de novo daqui a pouco.')
    expect(semMarcas('A ElevenLabs não aceita imitar artistas nem músicas que já existem. Descreva o som sem citar nomes.')).toBe('A IA não aceita imitar artistas nem músicas que já existem. Descreva o som sem citar nomes.')
  })
  it('a conta, a chave e o plano do serviço são só do administrador', () => {
    for (const t of [
      'A chave da Anthropic ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.',
      'O Google recusou a chave configurada (confira em Chaves das APIs).',
      'Os créditos da ElevenLabs acabaram.',
      'O plano da ElevenLabs não inclui a cópia de voz.',
      'O saldo da conta do Higgsfield acabou.',
      'O Nano Banana 3 não tem uso grátis: ligue o faturamento do projeto desta chave no Google AI Studio.',
    ])
      expect(semMarcas(t)).toBe(FORA)
  })
  it('o que não fala do serviço fica como está', () => {
    for (const t of ['Seus créditos acabaram. Veja os planos na tela Assinatura.', 'Sem conexão com o servidor.', 'A IA não devolveu um plano. Tente de novo.']) expect(semMarcas(t)).toBe(t)
  })
  it('o administrador lê a mensagem inteira', () => {
    marcarAdmin(true)
    expect(semMarcas('Os créditos da ElevenLabs acabaram.')).toBe('Os créditos da ElevenLabs acabaram.')
  })
})
