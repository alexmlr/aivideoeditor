export const SENHA_MIN = 10

/** Devolve o motivo da recusa, ou '' se a senha serve. */
export function problemaSenha(senha: string, confirmar: string, email?: string) {
  if (senha.length < SENHA_MIN) return `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`
  if (!/[A-Za-zÀ-ÿ]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.'
  if (email && senha.toLowerCase().includes(email.split('@')[0].toLowerCase())) return 'A senha não pode conter o seu e-mail.'
  if (senha !== confirmar) return 'As duas senhas não são iguais.'
  return ''
}

export function traduzErroAuth(msg: string) {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Este e-mail ainda não foi confirmado.'
  if (/rate limit|too many|security purposes/i.test(msg)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (/same.*password|different from the old/i.test(msg)) return 'A nova senha precisa ser diferente da atual.'
  if (/weak|pwned|leaked/i.test(msg)) return 'Essa senha é fraca ou já apareceu em vazamentos. Escolha outra.'
  if (/invalid.*(totp|code)|code.*invalid|expired/i.test(msg)) return 'Código inválido ou expirado. Confira o app e tente de novo.'
  if (/aal2|reauthentic/i.test(msg)) return 'Por segurança, confirme o código do Authenticator antes desta ação.'
  if (/fetch|network/i.test(msg)) return 'Sem conexão com o servidor. Confira sua internet.'
  return msg
}
