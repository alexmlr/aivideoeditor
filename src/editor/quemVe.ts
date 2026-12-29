// Quem está com o editor aberto é administrador? Só ele vê e escolhe o motor de cada IA; para as outras pessoas, é a IA do app.
// Fica fora dos componentes, para as mensagens de erro e os pedidos (quem marca é o EditorShell).
let admin = false
export const marcarAdmin = (v: boolean) => void (admin = v)
export const souAdmin = () => admin
