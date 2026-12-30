// As duas janelas do pé da lateral: Configurações e Conexões.
import { create } from 'zustand'

export type AbaConfig = 'aparencia' | 'edicao' | 'marca' | 'atalhos' | 'espaco'
export const useJanelaLado = create<{ aberta: '' | 'config' | 'conexoes'; aba: AbaConfig }>(() => ({ aberta: '', aba: 'aparencia' }))
export const abrirConfig = (aba?: AbaConfig) => useJanelaLado.setState((s) => ({ aberta: 'config', aba: aba ?? s.aba }))
export const abrirConexoes = () => useJanelaLado.setState({ aberta: 'conexoes' })
export const fecharJanelaLado = () => useJanelaLado.setState({ aberta: '' })
