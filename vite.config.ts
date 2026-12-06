import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// O `vite preview` usa os mesmos cabeçalhos de segurança da Vercel, para testar a CSP antes de publicar.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
const cabecalhos: Record<string, string> = Object.fromEntries(
  vercel.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]),
)
// Em http://localhost o navegador não deve tentar trocar para https.
cabecalhos['Content-Security-Policy'] = cabecalhos['Content-Security-Policy'].replace('; upgrade-insecure-requests', '')
delete cabecalhos['Strict-Transport-Security']

export default defineConfig({
  plugins: [react()],
  // NEXT_PUBLIC_: nomes que a integração Vercel ↔ Supabase cria (só URL e chave pública).
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { port: 5173 },
  // o ffmpeg.wasm cria o próprio worker (new URL(..., import.meta.url)): não pode passar pelo pré-empacotamento
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
  preview: { port: 5173, headers: cabecalhos },
})
