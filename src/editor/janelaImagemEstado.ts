// A janela que escolhe o logo ou o fundo da abertura (JanelaImagem.tsx): o que ela mostra e onde. Fora dela: quem a abre não a carrega.
import { create } from 'zustand'
import type { LadoVinheta } from '../core/vinheta'

export const useJanelaImagem = create<{ lado: LadoVinheta; k: 'logo' | 'foto'; x: number; y: number } | null>(() => null)
/** Abre a janela acima do ponto (x, y). */
export const abrirJanelaImagem = (lado: LadoVinheta, k: 'logo' | 'foto', x: number, y: number) => useJanelaImagem.setState({ lado, k, x, y }, true)
