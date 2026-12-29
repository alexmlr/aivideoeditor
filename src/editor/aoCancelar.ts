// O Esc numa janela (<dialog>). Quem desiste de escolher um arquivo, na janela do Windows ou do Mac, também faz o navegador avisar
// "cancel", e esse aviso sobe do campo de arquivo até a janela que está em volta: ele não fecha nada.
import type { SyntheticEvent } from 'react'

export const aoCancelar = (fechar: () => void) => (e: SyntheticEvent<HTMLDialogElement>) => {
  if (e.target !== e.currentTarget) return
  e.preventDefault()
  fechar()
}
