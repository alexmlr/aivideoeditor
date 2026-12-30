// Os vídeos de exemplo da tela inicial. Para mostrar um, ponha o arquivo em public/exemplos/ e escreva o nome em `video`
// (ex.: video: '/exemplos/podcast.mp4'). Sem vídeo, o cartão aparece como "em breve".
export interface Exemplo {
  titulo: string
  tipo: string
  formato: 'deitado' | 'em-pe'
  video?: string
}

export const EXEMPLOS: Exemplo[] = [
  { titulo: 'Reels de produto', tipo: 'Vídeo em pé', formato: 'em-pe' },
  { titulo: 'Corte de podcast', tipo: 'Vídeo em pé', formato: 'em-pe' },
  { titulo: 'Aula com motions', tipo: 'Vídeo deitado', formato: 'deitado' },
  { titulo: 'Vídeo para YouTube', tipo: 'Vídeo deitado', formato: 'deitado' },
]
