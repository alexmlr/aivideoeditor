import { describe, expect, it } from 'vitest'
import { passoUpload } from './passoUpload'

const inicio = { quadro: true, enqOk: false, podeDecupar: true, pronto: false, editando: false }

describe('o próximo passo no Upload', () => {
  it('primeiro o enquadramento, depois decupar e, com a decupagem pronta, a etapa seguinte', () => {
    expect(passoUpload(inicio)).toBe('enq')
    expect(passoUpload({ ...inicio, enqOk: true })).toBe('decupar')
    expect(passoUpload({ ...inicio, enqOk: true, podeDecupar: false })).toBeNull()
    expect(passoUpload({ ...inicio, enqOk: true, podeDecupar: false, pronto: true })).toBe('avanca')
  })
  it('o enquadramento continua em primeiro lugar, mesmo com a decupagem pronta', () => {
    expect(passoUpload({ ...inicio, pronto: true })).toBe('enq')
  })
  it('antes do quadro aparecer e enquanto a IA edita o vídeo todo, nada pulsa', () => {
    expect(passoUpload({ ...inicio, quadro: false })).toBeNull()
    expect(passoUpload({ ...inicio, enqOk: true, pronto: true, editando: true })).toBeNull()
  })
})
