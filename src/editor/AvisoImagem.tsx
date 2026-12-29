// Por cima da prévia, enquanto a imagem do vídeo não chega (imagemPresa.ts): diz o que houve e deixa tentar na hora.
import { useImagem } from './imagemPresa'
import './avisoImagem.css'

/** `fundo`: a miniatura do vídeo, para a prévia não ficar preta. */
export function AvisoImagem({ fundo }: { fundo?: string }) {
  const { vezes, tentar } = useImagem()
  if (!vezes) return null
  return (
    <div className="avimg pr-local" role="status" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {fundo && <img alt="" src={fundo} />}
      <div>
        <i aria-hidden="true" />
        <b>A imagem está demorando</b>
        <span>
          {vezes < 3
            ? 'O navegador parou de mostrar o vídeo. Nada se perdeu: o editor já está tentando de novo.'
            : 'Se ela não voltar, feche o navegador por completo e abra de novo.'}
        </span>
        <button type="button" onClick={tentar}>
          Tentar agora
        </button>
      </div>
    </div>
  )
}
