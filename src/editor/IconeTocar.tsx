/** Tocar que vira pausar (e volta): as duas metades do triângulo se transformam nas duas barras. */
export function IconeTocar({ tocando }: { tocando: boolean }) {
  return (
    <svg className={'itocar' + (tocando ? ' on' : '')} viewBox="0 0 24 24" aria-hidden="true">
      <path d={tocando ? 'M7.6 6L10 6L10 18L7.6 18ZM14 6L16.4 6L16.4 18L14 18Z' : 'M7.8 5.6L13.2 8.8L13.2 15.2L7.8 18.4ZM13.2 8.8L18.6 12L18.6 12L13.2 15.2Z'} />
    </svg>
  )
}
