// O motor que cria as imagens (a miniatura da Finalização, "Gerar mídias com Zivo IA" e a cena da abertura): o Nano Banana 3, direto no
// Google. O pedido é do gerarIA.ts, e o preço espelha o da Edge Function "gerar-imagem" (26/12/2026).
// Vídeos com IA ainda não têm motor: onde eles seriam pedidos, a tela diz isso (VideoEmBreve.tsx).
export type TarefaIA = 'miniatura' | 'imagem'

export const MOTOR_IMAGEM = {
  id: 'nano-banana-3',
  nome: 'Nano Banana 3',
  /** US$ por imagem: em 2K ela custa US$ 0,0504, e o resto é quase todo o raciocínio dele (medido em 26/12/2026: US$ 0,0658 com o quadro). */
  usd: 0.066,
  /** Segundos que uma imagem costuma levar, para o andamento na tela (ele não diz quanto falta). */
  espera: 25,
}

export const VIDEO_EM_BREVE = 'Motor de vídeo em Breve'
