// Avatar do usuário no bucket público "avatar" do Supabase (jpeg/png, no máximo 200 KB).
// A imagem é recortada em quadrado e reduzida no navegador antes do envio, então
// qualquer foto comum cabe no limite.
import { supabase } from './supabase'

export const BUCKET_AVATAR = 'avatar'
export const AVATAR_MAX_BYTES = 200 * 1024
const LADO = 256
const TIPOS_ACEITOS = ['image/jpeg', 'image/png']

export function urlAvatar(caminho: string | null | undefined): string | null {
  if (!caminho) return null
  return supabase.storage.from(BUCKET_AVATAR).getPublicUrl(caminho).data.publicUrl
}

/** Iniciais para o avatar sem foto: "Ana Souza" → "AS"; "ana@x.com" → "AN". */
export function iniciais(nome: string | null | undefined, email: string | null | undefined): string {
  const base = (nome || '').trim()
  if (base) {
    const p = base.split(/\s+/)
    return ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : p[0][1] || '')).toUpperCase()
  }
  return (email || '?').slice(0, 2).toUpperCase()
}

async function reduzir(arquivo: File): Promise<Blob> {
  const bmp = await createImageBitmap(arquivo)
  const lado = Math.min(bmp.width, bmp.height)
  const c = document.createElement('canvas')
  c.width = c.height = Math.min(LADO, lado)
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(bmp, (bmp.width - lado) / 2, (bmp.height - lado) / 2, lado, lado, 0, 0, c.width, c.height)
  bmp.close()
  for (const q of [0.88, 0.8, 0.7, 0.6]) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q))
    if (b && b.size <= AVATAR_MAX_BYTES) return b
  }
  throw new Error('Não foi possível reduzir a imagem para 200 KB.')
}

/** Envia a imagem, grava no perfil e apaga o avatar anterior. Devolve o caminho novo. */
export async function enviarAvatar(arquivo: File, userId: string, anterior?: string | null): Promise<string> {
  if (!TIPOS_ACEITOS.includes(arquivo.type)) throw new Error('Use uma imagem JPG ou PNG.')
  const blob = await reduzir(arquivo)
  const caminho = `${userId}/${Date.now()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET_AVATAR)
    .upload(caminho, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
  if (error) throw new Error('Falha ao enviar a imagem: ' + error.message)
  const { error: e2 } = await supabase.rpc('perfil_definir_avatar', { p_caminho: caminho })
  if (e2) {
    await supabase.storage.from(BUCKET_AVATAR).remove([caminho])
    throw new Error('Falha ao salvar no perfil: ' + e2.message)
  }
  if (anterior && anterior !== caminho) await supabase.storage.from(BUCKET_AVATAR).remove([anterior])
  return caminho
}

export async function removerAvatar(anterior: string | null | undefined) {
  const { error } = await supabase.rpc('perfil_definir_avatar', { p_caminho: null })
  if (error) throw new Error(error.message)
  if (anterior) await supabase.storage.from(BUCKET_AVATAR).remove([anterior])
}
