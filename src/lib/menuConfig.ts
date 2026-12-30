// Itens do menu Configurações (só admin). Sem preferência, em ordem alfabética; cada admin pode reordenar, e a ordem
// fica no perfil dele (profiles.ordem_menu). Um item novo, que não está na ordem salva, entra no fim.

export interface ItemConfig {
  id: string
  nome: string
  para: string
  icone: string
}

export const ITENS_CONFIG: ItemConfig[] = [
  { id: 'analytics', nome: 'Analytics', para: '/admin/analytics', icone: 'grafico' },
  { id: 'usuarios', nome: 'Usuários', para: '/admin/usuarios', icone: 'equipe' },
  { id: 'organizacoes', nome: 'Organizações', para: '/admin/organizacoes', icone: 'empresa' },
  { id: 'planos', nome: 'Planos', para: '/admin/planos', icone: 'plano' },
  { id: 'chaves', nome: 'Chaves das APIs', para: '/admin/chaves', icone: 'chave' },
  { id: 'geral', nome: 'Geral', para: '/admin/geral', icone: 'ajustes' },
  { id: 'termos', nome: 'Termos e privacidade', para: '/admin/termos', icone: 'escudo' },
]

export const alfabetica = (itens: ItemConfig[]) => [...itens].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

export function ordenar(itens: ItemConfig[], ordem: string[] | null | undefined): ItemConfig[] {
  const base = alfabetica(itens)
  if (!ordem?.length) return base
  const pos = (id: string) => {
    const i = ordem.indexOf(id)
    return i < 0 ? Infinity : i
  }
  // sort é estável: os que não estão na ordem salva ficam no fim, em ordem alfabética
  return base.sort((a, b) => pos(a.id) - pos(b.id))
}

/** Move o item da posição `de` para a posição `para`. */
export function mover<T>(lista: T[], de: number, para: number): T[] {
  if (de === para || para < 0 || para >= lista.length) return lista
  const nova = [...lista]
  nova.splice(para, 0, nova.splice(de, 1)[0])
  return nova
}

export const ehAlfabetica = (itens: ItemConfig[]) => alfabetica(itens).every((x, i) => x.id === itens[i].id)
