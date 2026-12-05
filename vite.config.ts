import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // NEXT_PUBLIC_: nomes que a integração Vercel ↔ Supabase cria (só URL e chave pública).
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { port: 5173 },
})
