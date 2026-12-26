// CPF e CNPJ, com os dígitos verificadores. A mesma regra está em src/lib/documento.ts (a tela confere antes).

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
