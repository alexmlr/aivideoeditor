// Os desenhos de cada parte da edição com IA (no plano e no andamento).
import type { ItemPasso } from './editarTudo'
import { IC_GALERIA } from './GaleriaTemplates'

export const ICONES: Record<ItemPasso, string> = {
  cortes: 'M6.6 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM17.4 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM8.3 15.5L16.9 3.9M15.7 15.5L7.1 3.9',
  audio: 'M4 10.2v3.6M8 6.8v10.4M12 3.8v16.4M16 7.8v8.4M20 10.2v3.6',
  voz: 'M12 14.5a3.3 3.3 0 0 0 3.3-3.3V6.8a3.3 3.3 0 0 0-6.6 0v4.4a3.3 3.3 0 0 0 3.3 3.3zM6 11a6 6 0 0 0 12 0M12 17v3.5',
  trilha: 'M9 17.5V6.2l10-2v11.3M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  abertura: 'M5.5 5.5v13M10 6.2v11.6l9-5.8z',
  minhas: 'M3.5 8a2 2 0 0 1 2-2h3.9l2 2.2h7.1a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM9 13.8l2.1 2.1 4-4.2',
  midias: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5',
  motions: 'M12 4l1.9 5.1L19 11l-5.1 1.9L12 18l-1.9-5.1L5 11l5.1-1.9zM19 16.5v4M17 18.5h4',
  template: IC_GALERIA,
  legendas: 'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5zM6.8 14.5h4.4M14 14.5h3.2',
  encerramento: 'M18.5 5.5v13M5 6.2v11.6l9-5.8z',
  miniatura: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM6.5 9.5h5M6.5 13h3M11.5 19c.4-3 2-4.6 4.3-4.6s3.9 1.6 4.3 4.6M15.8 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
}
export const IC_CERTO = 'M5.5 12.6l4.3 4.2L18.6 7.6'
/** O padrão dos próximos motions. */
export const IC_ESTRELA = 'M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.9l5.4-.8z'
/** A mesma imagem outra vez (a abertura também no encerramento). */
export const IC_REPETE = 'M4 7.5A2.5 2.5 0 0 1 6.5 5h7A2.5 2.5 0 0 1 16 7.5v5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 12.5zM8.5 19h9a2.5 2.5 0 0 0 2.5-2.5V10'
