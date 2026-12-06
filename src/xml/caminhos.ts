/** Nome do arquivo num caminho com / ou \ (Path.GetFileName do .NET). */
export function nomeArquivo(caminho: string): string {
  const partes = caminho.split(/[\\/]/)
  return partes[partes.length - 1]
}

/**
 * Caminho do disco → pathurl do Premiere: file://localhost/C%3a/pasta/arquivo.
 * Cada parte é escapada como o Uri.EscapeDataString do PowerShell 5.1 (.NET Framework, regra RFC 2396),
 * que é o mesmo que o encodeURIComponent: ! ' ( ) * ficam como estão.
 */
export function urlArquivo(caminho: string): string {
  const partes = caminho.replace(/\\/g, '/').split('/')
  // Mac/Linux (/Users/...): file://localhost/Users/...
  if (caminho.startsWith('/')) return 'file://localhost' + partes.map(encodeURIComponent).join('/')
  const drive = partes[0].replace(/:/g, '%3a')
  return `file://localhost/${drive}/` + partes.slice(1).map(encodeURIComponent).join('/')
}
