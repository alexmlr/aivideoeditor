// Empresas (organizações corporativas) de que a pessoa faz parte, com o papel dela em cada uma.
import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from './supabase'

export interface MinhaEmpresa {
  id: string
  nome: string
  vagas: number
  papel: 'gestor' | 'editor'
}

export interface EmpresasCtx {
  /** null enquanto carrega. */
  empresas: MinhaEmpresa[] | null
  erro: string
  recarregar: () => void
}

/** Recarrega quando `chave` muda (a troca de tela), para o menu acompanhar entradas e saídas. */
export function useMinhasEmpresas(usuario: string | undefined, chave: string): EmpresasCtx {
  const [empresas, setEmpresas] = useState<MinhaEmpresa[] | null>(null)
  const [erro, setErro] = useState('')
  const [vez, setVez] = useState(0)

  useEffect(() => {
    if (!usuario) return
    let vivo = true
    // o filtro por usuário é necessário porque o admin da plataforma lê os membros de todas
    supabase
      .from('organizacao_membros')
      .select('papel, org:organizacoes!inner(id, nome, vagas, tipo)')
      .eq('usuario_id', usuario)
      .eq('org.tipo', 'corporativo')
      .then(({ data, error }) => {
        if (!vivo) return
        setErro(error?.message ?? '')
        if (error) return
        const linhas = data as unknown as { papel: MinhaEmpresa['papel']; org: { id: string; nome: string; vagas: number } }[]
        setEmpresas(
          linhas
            .map((l) => ({ id: l.org.id, nome: l.org.nome, vagas: l.org.vagas, papel: l.papel }))
            .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
        )
      })
    return () => {
      vivo = false
    }
  }, [usuario, chave, vez])

  const recarregar = useCallback(() => setVez((v) => v + 1), [])
  return { empresas, erro, recarregar }
}

/** Para as telas dentro do PlataformaLayout. */
export const useEmpresas = () => useOutletContext<EmpresasCtx>()
