// Aritmética e formatação idênticas às do gerador original em PowerShell 5.1 (.NET Framework),
// para o XML sair quadro a quadro igual.

/** Math.Round do .NET: o meio exato (x,5) vai para o par mais próximo. */
export function roundEven(x: number): number {
  const f = Math.floor(x)
  const d = x - f
  if (d > 0.5) return f + 1
  if (d < 0.5) return f
  return f % 2 === 0 ? f : f + 1
}

/** [Math]::Round(x, casas) do .NET Framework: escala, arredonda para o par e volta. */
export function roundEvenCasas(x: number, casas: number): number {
  const p = 10 ** casas
  return roundEven(x * p) / p
}

/**
 * Subtração de dois valores do plano. O PowerShell lê os números decimais do JSON como Decimal (exatos)
 * e subtrai sem erro de ponto flutuante; com até 3 casas, a conta em milésimos inteiros dá o mesmo resultado.
 */
export function subDecimal(a: number, b: number): number {
  return (Math.round(a * 1000) - Math.round(b * 1000)) / 1000
}

/** [string] de um Double calculado no PowerShell 5.1: 15 algarismos significativos, notação científica do .NET. */
export function textoDouble(v: number): string {
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v)
  const curto = Number(v.toPrecision(15))
  const exp = Math.floor(Math.log10(Math.abs(curto)))
  if (exp < -5 || exp >= 15) {
    const [m, e] = curto.toExponential().split('e')
    const n = Number(e)
    return `${m}E${n < 0 ? '-' : '+'}${String(Math.abs(n)).padStart(2, '0')}`
  }
  return String(curto)
}

/** Ticks do Premiere (inteiros grandes): conta exata com BigInt. */
export function ticks(quadros: number, porQuadro: bigint): string {
  return (BigInt(quadros) * porQuadro).toString()
}
