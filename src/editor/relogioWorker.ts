// O relógio de relogio.ts: devolve o número do pedido quando o tempo dele passa.
onmessage = ({ data: [id, ms] }: MessageEvent<[number, number]>) => {
  setTimeout(() => postMessage(id), ms)
}
