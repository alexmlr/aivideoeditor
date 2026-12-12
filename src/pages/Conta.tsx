import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Factor } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { NovaSenhaForm } from '../auth/NovaSenhaForm'
import { MfaCadastro } from '../auth/MfaCadastro'
import { traduzErroAuth } from '../auth/senha'
import { enviarAvatar, removerAvatar } from '../lib/avatar'
import { Avatar } from '../components/Avatar'
import { Icone } from '../components/Icone'

function Perfil() {
  const { session, perfil, recarregarPerfil } = useAuth()
  const [nome, setNome] = useState(perfil?.nome ?? '')
  const [ocupado, setOcupado] = useState<'' | 'foto' | 'nome'>('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  const userId = session?.user.id

  async function trocarFoto(f: File | undefined) {
    if (!f || !userId) return
    setMsg(null)
    setOcupado('foto')
    try {
      await enviarAvatar(f, userId, perfil?.avatar)
      recarregarPerfil()
      setMsg({ ok: true, texto: 'Foto atualizada.' })
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
    } finally {
      setOcupado('')
      if (arquivo.current) arquivo.current.value = ''
    }
  }

  async function tirarFoto() {
    setMsg(null)
    setOcupado('foto')
    try {
      await removerAvatar(perfil?.avatar)
      recarregarPerfil()
      setMsg({ ok: true, texto: 'Foto removida.' })
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
    } finally {
      setOcupado('')
    }
  }

  async function salvarNome(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    setOcupado('nome')
    const { error } = await supabase.rpc('perfil_definir_nome', { p_nome: nome })
    setOcupado('')
    if (error) return setMsg({ ok: false, texto: error.message })
    recarregarPerfil()
    setMsg({ ok: true, texto: 'Nome salvo.' })
  }

  return (
    <section>
      <h2>Perfil</h2>
      <div className="perfil-linha">
        <div className="perfil-foto">
          <Avatar caminho={perfil?.avatar} nome={perfil?.nome} email={session?.user.email} tam={88} />
          <button className="perfil-camera" aria-label="Trocar foto" disabled={!!ocupado} onClick={() => arquivo.current?.click()}>
            <Icone n="camera" tam={16} />
          </button>
        </div>
        <div className="perfil-acoes">
          <input ref={arquivo} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => trocarFoto(e.target.files?.[0])} />
          <div className="linha-botoes">
            <button className="primary" disabled={!!ocupado} onClick={() => arquivo.current?.click()}>
              {ocupado === 'foto' ? 'Enviando…' : perfil?.avatar ? 'Trocar foto' : 'Enviar foto'}
            </button>
            {perfil?.avatar && <button disabled={!!ocupado} onClick={tirarFoto}>Remover</button>}
          </div>
          <p className="dica">JPG ou PNG. A imagem é recortada em quadrado e reduzida automaticamente.</p>
        </div>
      </div>
      <form className="nome-linha" onSubmit={salvarNome}>
        <label className="field">
          <span className="lab">Nome</span>
          <input value={nome} maxLength={80} placeholder="Como você quer ser chamado" onChange={(e) => setNome(e.target.value)} />
        </label>
        <button type="submit" disabled={!!ocupado || nome.trim() === (perfil?.nome ?? '')}>
          {ocupado === 'nome' ? 'Salvando…' : 'Salvar nome'}
        </button>
      </form>
      {msg && <div className={'msg ' + (msg.ok ? 'ok' : 'err')} role={msg.ok ? 'status' : 'alert'}>{msg.texto}</div>}
    </section>
  )
}

export function Conta() {
  const { session, perfil } = useAuth()
  const [senhaOk, setSenhaOk] = useState(false)
  const [fator, setFator] = useState<Factor | null>(null)
  const [cadastrando, setCadastrando] = useState(false)
  const [erro, setErro] = useState('')

  async function carregarFatores() {
    const { data } = await supabase.auth.mfa.listFactors()
    setFator(data?.totp.find((f) => f.status === 'verified') ?? null)
  }

  useEffect(() => {
    carregarFatores()
  }, [])

  async function desativar() {
    if (!fator) return
    setErro('')
    const { error } = await supabase.auth.mfa.unenroll({ factorId: fator.id })
    if (error) return setErro(traduzErroAuth(error.message))
    await supabase.auth.refreshSession()
    carregarFatores()
  }

  const admin = perfil?.role === 'admin'

  return (
    <div className="card conta pagina">
      <h1>Meu perfil</h1>
      <p className="sub">{session?.user.email}</p>

      <Perfil />

      <section>
        <h2>Senha</h2>
        {senhaOk ? (
          <div className="msg ok" role="status">Senha alterada.</div>
        ) : (
          <NovaSenhaForm email={session?.user.email} rotulo="Trocar senha" aoConcluir={() => setSenhaOk(true)} />
        )}
      </section>

      <section>
        <h2>Verificação em 2 etapas</h2>
        {fator ? (
          <>
            <p className="sub">
              <span className="tag ok">Ativa</span> desde {new Date(fator.created_at).toLocaleDateString('pt-BR')}.
              O login pede o código do Authenticator depois da senha.
            </p>
            {admin ? (
              <p className="dica">Obrigatória para administradores.</p>
            ) : (
              <button onClick={desativar}>Desativar</button>
            )}
          </>
        ) : cadastrando ? (
          <MfaCadastro aoConcluir={() => { setCadastrando(false); carregarFatores() }} />
        ) : (
          <>
            <p className="sub">Além da senha, o login pede um código de 6 dígitos do Google Authenticator no celular.</p>
            <button className="primary" onClick={() => setCadastrando(true)}>Ativar</button>
          </>
        )}
        {erro && <div className="msg err" role="alert">{erro}</div>}
      </section>
    </div>
  )
}
