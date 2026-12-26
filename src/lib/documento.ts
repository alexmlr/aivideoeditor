// CPF e CNPJ, com os dígitos verificadores. A mesma regra está em supabase/functions/_shared/documento.ts (o servidor confere de novo).

function digitos(v: string) {
  return v.replace(/\D/g, '')
}

function cpfValido(c: string) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false
  for (const n of [9, 10]) {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i)
    if (((soma * 10) % 11) % 10 !== Number(c[n])) return false
  }
  return true
}

function cnpjValido(c: string) {
  if (!/^\d{14}$/.test(c) || /^(\d)\1+$/.test(c)) return false
  for (const n of [12, 13]) {
    let soma = 0
    let peso = n - 7
    for (let i = 0; i < n; i++) {
      soma += Number(c[i]) * peso
      peso = peso === 2 ? 9 : peso - 1
    }
    const dv = soma % 11 < 2 ? 0 : 11 - (soma % 11)
    if (dv !== Number(c[n])) return false
  }
  return true
}

/** Só os dígitos, se for um CPF ou CNPJ válido; senão null. */
export function documentoValido(v: unknown): string | null {
  const d = digitos(String(v ?? ''))
  return cpfValido(d) || cnpjValido(d) ? d : null
}

/** Máscara enquanto digita: 000.000.000-00 ou 00.000.000/0000-00. */
export function formatarDocumento(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 14)
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}
