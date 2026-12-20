// Configurações gerais do site (tabela public.site_config): título e descrição da página, favicon e logomarca.
// Todos leem; só o admin altera (tela Configurações → Geral). As imagens ficam no bucket público "marca".
// A última versão lida fica guardada no navegador, para a marca e o título certos aparecerem já no primeiro quadro.
import { create } from 'zustand'
import { supabase } from './supabase'

export interface SiteConfig {
  titulo: string
  descricao: string | null
  favicon: string | null
  logo: string | null
  logo_escuro: string | null
}
export type Imagem = 'favicon' | 'logo' | 'logo_escuro'

export const BUCKET_MARCA = 'marca'
export const MARCA_MAX_BYTES = 1024 * 1024
export const TITULO_MAX = 70
export const DESCRICAO_MAX = 160
const PADRAO: SiteConfig = { titulo: 'Assistente Edição', descricao: null, favicon: null, logo: null, logo_escuro: null }
const CHAVE = 'edv-site'

function lerCache(): SiteConfig {
  try {
    return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') }
  } catch {
    return PADRAO
  }
}

export const useSite = create<SiteConfig>(() => lerCache())

export function urlMarca(caminho: string | null | undefined): string | null {
  return caminho ? supabase.storage.from(BUCKET_MARCA).getPublicUrl(caminho).data.publicUrl : null
}

/** Título, descrição e ícone na aba do navegador. */
function aplicarNoHead(c: SiteConfig) {
  document.title = c.titulo
  let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (c.descricao) {
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'description'
      document.head.appendChild(meta)
    }
    meta.content = c.descricao
  } else meta?.remove()
  const icone = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icone) {
    icone.href = urlMarca(c.favicon) ?? '/favicon.svg'
    icone.type = c.favicon ? 'image/png' : 'image/svg+xml'
  }
}

function definir(c: SiteConfig) {
  useSite.setState(c, true)
  aplicarNoHead(c)
  localStorage.setItem(CHAVE, JSON.stringify(c))
}

/** Aplica a versão guardada e busca a atual no banco. Chamada uma vez, ao abrir o app. */
export async function iniciarSite() {
  aplicarNoHead(useSite.getState())
  const { data } = await supabase.from('site_config').select('titulo, descricao, favicon, logo, logo_escuro').maybeSingle()
  if (data) definir(data as SiteConfig)
}

async function atualizar(campos: Partial<SiteConfig>) {
  // .select() confirma que a linha mudou: a RLS ignora em silêncio uma edição sem permissão
  const { data, error } = await supabase.from('site_config').update(campos).eq('id', true)
    .select('titulo, descricao, favicon, logo, logo_escuro').maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('Sem permissão para alterar. Entre de novo com a verificação em 2 etapas.')
  definir(data as SiteConfig)
}

export const salvarTextos = (titulo: string, descricao: string) =>
  atualizar({ titulo: titulo.trim(), descricao: descricao.trim() || null })

/** Tipo pelo conteúdo declarado ou, se o navegador não informar, pela extensão. */
function tipoDe(f: File): string {
  if (f.type) return f.type === 'image/jpg' ? 'image/jpeg' : f.type
  const ext = f.name.split('.').pop()?.toLowerCase()
  return ext === 'svg' ? 'image/svg+xml' : ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ''
}

/** SVG pode levar código; a marca é mostrada como imagem (o código não roda), mas recusamos na entrada mesmo assim. */
export function svgSeguro(texto: string): boolean {
  return !/<script|<foreignObject|\son[a-z]+\s*=|javascript:|<iframe|<embed|<object/i.test(texto)
}

export function validarImagem(tipo: Imagem, f: File): string | null {
  const t = tipoDe(f)
  const aceitos = tipo === 'favicon' ? ['image/png'] : ['image/png', 'image/jpeg', 'image/svg+xml']
  if (!aceitos.includes(t)) return tipo === 'favicon' ? 'Use uma imagem PNG.' : 'Use uma imagem SVG, PNG ou JPG.'
  if (f.size > MARCA_MAX_BYTES) return 'A imagem passa de 1 MB.'
  return null
}

const EXTENSAO: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }

/** Envia a imagem, grava o caminho e apaga a anterior. Nome novo a cada envio, para o navegador não mostrar a antiga. */
export async function enviarImagem(tipo: Imagem, f: File) {
  const erro = validarImagem(tipo, f)
  if (erro) throw new Error(erro)
  const t = tipoDe(f)
  if (t === 'image/svg+xml' && !svgSeguro(await f.text())) throw new Error('Este SVG tem código embutido. Exporte de novo sem scripts.')
  const anterior = useSite.getState()[tipo]
  const caminho = `${tipo}/${Date.now()}.${EXTENSAO[t]}`
  const { error } = await supabase.storage.from(BUCKET_MARCA).upload(caminho, f, { contentType: t, cacheControl: '31536000', upsert: false })
  if (error) throw new Error('Falha ao enviar a imagem: ' + error.message)
  try {
    await atualizar({ [tipo]: caminho })
  } catch (e) {
    await supabase.storage.from(BUCKET_MARCA).remove([caminho])
    throw e
  }
  if (anterior) await supabase.storage.from(BUCKET_MARCA).remove([anterior])
}

export async function removerImagem(tipo: Imagem) {
  const anterior = useSite.getState()[tipo]
  await atualizar({ [tipo]: null })
  if (anterior) await supabase.storage.from(BUCKET_MARCA).remove([anterior])
}
