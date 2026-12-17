// Ícones de traço da plataforma (24×24, herdam a cor do texto).
const P: Record<string, string> = {
  inicio: 'M4 11l8-6 8 6v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z',
  editor: 'M3 6.5A1.5 1.5 0 014.5 5h15A1.5 1.5 0 0121 6.5v11a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5zM10 9l5 3-5 3z',
  perfil: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-4 4-6 8-6s7 2 8 6',
  equipe: 'M9 11.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.8c2 .7 3.2 2.4 3.6 5.2',
  empresa: 'M4 21V5a1 1 0 011-1h9a1 1 0 011 1v16M15 9h4a1 1 0 011 1v11M2.5 21h19M8 8h3M8 12h3M8 16h3',
  chave: 'M14.5 9.5a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM13.2 12.7L20 19.5M17 16.5l2-2M15 14.5l2-2',
  grafico: 'M4 4v16h16M8.5 16v-4M13 16V8M17.5 16v-6',
  plano: 'M3 7.5A1.5 1.5 0 014.5 6h15A1.5 1.5 0 0121 7.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 16.5zM3 10.5h18M6.5 14.5h4',
  lua: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  sair: 'M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 16l4-4-4-4M14 12H4',
  mais: 'M12 5v14M5 12h14',
  enviar: 'M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3',
  seta: 'M5 12h14M13 6l6 6-6 6',
  escudo: 'M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z',
  cortes: 'M6.5 20a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM17.5 20a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8.3 15.3L19 3M15.7 15.3L5 3',
  midia: 'M4 4h16v16H4zM9 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM20 15l-5-5L4 20',
  exportar: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  pasta: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  fechar: 'M6 6l12 12M18 6L6 18',
  camera: 'M4 8a2 2 0 012-2h2l1.5-2h5L16 6h2a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
}

export function Icone({ n, tam = 17 }: { n: keyof typeof P | string; tam?: number }) {
  return (
    <svg className="ico" width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n] ?? ''} />
    </svg>
  )
}
