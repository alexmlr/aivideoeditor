// O Zivo, o mascote, em pose: o desenho original (mascote-zivo.svg), com os braços, a boca, os olhos e os acessórios trocáveis. Quem o põe numa
// cena (na cozinha, jogando, falando para a câmera) é o MundosZivo.tsx. As medidas são as do desenho: 780 × 860, a partir de (100, 80).
import type { ReactNode } from 'react'
import './zivo.css'

// os degradês do desenho ficam uma vez só na página: cada Zivo só aponta para eles
const TINTAS =
  '<linearGradient id="zv-corpo" gradientUnits="userSpaceOnUse" x1="398" y1="327" x2="633" y2="745"><stop offset="0" stop-color="#5BAEFA"/><stop offset="0.23" stop-color="#529BF5"/><stop offset="0.53" stop-color="#4C72F6"/><stop offset="0.84" stop-color="#634CF5"/><stop offset="1" stop-color="#6A3FF5"/></linearGradient><linearGradient id="zv-corpo-sombra" gradientUnits="userSpaceOnUse" x1="437" y1="397" x2="653" y2="780"><stop offset="0" stop-color="#4480EA"/><stop offset="0.49" stop-color="#4859E6"/><stop offset="0.66" stop-color="#4E46E5"/><stop offset="0.86" stop-color="#5D34EC"/><stop offset="1" stop-color="#6229ED"/></linearGradient><linearGradient id="zv-corpo-topete" gradientUnits="userSpaceOnUse" x1="440" y1="280" x2="600" y2="300"><stop offset="0" stop-color="#4A90EF"/><stop offset="1" stop-color="#447CEB"/></linearGradient><linearGradient id="zv-braco-e" gradientUnits="userSpaceOnUse" x1="170" y1="370" x2="320" y2="520"><stop offset="0" stop-color="#5BB3FC"/><stop offset="0.5" stop-color="#4F93F7"/><stop offset="1" stop-color="#476FF4"/></linearGradient><linearGradient id="zv-braco-e-sombra" gradientUnits="userSpaceOnUse" x1="185" y1="450" x2="325" y2="560"><stop offset="0" stop-color="#4484EE"/><stop offset="1" stop-color="#2A38C8"/></linearGradient><linearGradient id="zv-braco-d" gradientUnits="userSpaceOnUse" x1="722" y1="590" x2="832" y2="650"><stop offset="0" stop-color="#476CF6"/><stop offset="1" stop-color="#54A2F6"/></linearGradient><linearGradient id="zv-braco-d-sombra" gradientUnits="userSpaceOnUse" x1="700" y1="520" x2="748" y2="690"><stop offset="0" stop-color="#3146CE"/><stop offset="1" stop-color="#4664F0"/></linearGradient><linearGradient id="zv-perna-e" gradientUnits="userSpaceOnUse" x1="335" y1="760" x2="390" y2="885"><stop offset="0" stop-color="#4A7AF7"/><stop offset="1" stop-color="#6A34F5"/></linearGradient><linearGradient id="zv-perna-e-sombra" gradientUnits="userSpaceOnUse" x1="360" y1="760" x2="420" y2="850"><stop offset="0" stop-color="#3D4FDC"/><stop offset="1" stop-color="#4A30D6"/></linearGradient><linearGradient id="zv-sola" gradientUnits="userSpaceOnUse" x1="290" y1="825" x2="370" y2="885"><stop offset="0" stop-color="#3B46D6"/><stop offset="1" stop-color="#4E2ED6"/></linearGradient><linearGradient id="zv-perna-d" gradientUnits="userSpaceOnUse" x1="600" y1="790" x2="600" y2="900"><stop offset="0" stop-color="#5C4CF5"/><stop offset="1" stop-color="#7030F6"/></linearGradient><linearGradient id="zv-perna-d-sombra" gradientUnits="userSpaceOnUse" x1="550" y1="795" x2="600" y2="880"><stop offset="0" stop-color="#392CC6"/><stop offset="1" stop-color="#5A2EE0"/></linearGradient><linearGradient id="zv-bola" gradientUnits="userSpaceOnUse" x1="598" y1="118" x2="632" y2="160"><stop offset="0" stop-color="#5BB0FB"/><stop offset="1" stop-color="#4A84F6"/></linearGradient><linearGradient id="zv-bola-sombra" gradientUnits="userSpaceOnUse" x1="612" y1="138" x2="640" y2="160"><stop offset="0" stop-color="#4676F0"/><stop offset="1" stop-color="#3F5CEE"/></linearGradient><linearGradient id="zv-iris" gradientUnits="userSpaceOnUse" x1="0" y1="395" x2="0" y2="447"><stop offset="0" stop-color="#05060F"/><stop offset="1" stop-color="#1B2750"/></linearGradient><linearGradient id="zv-mecha-1" gradientUnits="userSpaceOnUse" x1="440" y1="200" x2="450" y2="300"><stop offset="0" stop-color="#66BCFD"/><stop offset="1" stop-color="#4F92F8"/></linearGradient><linearGradient id="zv-mecha-1-sombra" gradientUnits="userSpaceOnUse" x1="490" y1="230" x2="460" y2="300"><stop offset="0" stop-color="#3F6AE8"/><stop offset="1" stop-color="#2B42CC"/></linearGradient><linearGradient id="zv-mecha-2" gradientUnits="userSpaceOnUse" x1="510" y1="165" x2="500" y2="300"><stop offset="0" stop-color="#58AEFB"/><stop offset="1" stop-color="#4668F4"/></linearGradient><linearGradient id="zv-mecha-2-sombra" gradientUnits="userSpaceOnUse" x1="570" y1="190" x2="530" y2="300"><stop offset="0" stop-color="#3550DC"/><stop offset="1" stop-color="#1E1BA9"/></linearGradient><linearGradient id="zv-mecha-3" gradientUnits="userSpaceOnUse" x1="610" y1="210" x2="550" y2="300"><stop offset="0" stop-color="#8E5BFB"/><stop offset="1" stop-color="#5A35EE"/></linearGradient><linearGradient id="zv-mecha-3-sombra" gradientUnits="userSpaceOnUse" x1="640" y1="242" x2="580" y2="300"><stop offset="0" stop-color="#5A2EE0"/><stop offset="1" stop-color="#2A1BB0"/></linearGradient>' +
  '<linearGradient id="zv-be-f" gradientUnits="userSpaceOnUse" x1="0" y1="440" x2="0" y2="760"><stop offset="0" stop-color="#5BB3FC"/><stop offset="1" stop-color="#476FF4"/></linearGradient><linearGradient id="zv-bd-f" gradientUnits="userSpaceOnUse" x1="0" y1="440" x2="0" y2="760"><stop offset="0" stop-color="#58A6FA"/><stop offset="1" stop-color="#4A5FF5"/></linearGradient>'
if (typeof document !== 'undefined' && !document.getElementById('zv-tintas')) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.id = 'zv-tintas'
  s.setAttribute('width', '0')
  s.setAttribute('height', '0')
  s.setAttribute('aria-hidden', 'true')
  s.style.position = 'absolute'
  s.innerHTML = TINTAS
  document.body.prepend(s)
}

const ACENA = (
  <>
    <path d="M345 492C312 484 284 462 268 432C270 416 282 408 285 392C288 374 268 364 256 374C247 381 245 390 241 397C241 380 239 366 235 353C228 332 198 336 198 356C198 367 201 376 203 386C196 376 189 368 181 362C164 351 145 366 153 383C158 393 166 400 174 409C166 404 159 402 152 402C133 403 130 424 143 433C158 443 172 450 182 464C190 477 196 484 204 492C226 536 272 564 345 580Z" fill="url(#zv-braco-e)" />
    <path d="M143 433C158 443 172 450 182 464C190 477 196 484 204 492C226 536 272 564 345 580L345 492C333.78 489.28 323.14 484.94 313.35 479.22C322 512 308 531 286 530C256 528 230 504 214 474C202 460 176 452 143 433Z" fill="url(#zv-braco-e-sombra)" />
  </>
)
const SOLTO = (
  <>
    <path d="M680 490C738 508 780 556 800 602C808 618 823 634 829 656C837 676 838 700 828 709C822 715 814 714 810 709C811 720 805 729 796 729C790 729 786 726 784 721C782 729 774 732 768 728C758 720 762 704 760 686C757 702 746 711 736 703C725 692 737 672 742 652C734 634 722 616 700 598C692 562 686 526 680 490Z" fill="url(#zv-braco-d)" />
    <path d="M680 490C704.36 497.56 725.9 510.41 744.17 526.19C722 545 720 576 732 602C742 622 752 640 749 656C744 672 737 684 740 705C738 705 737 704 736 703C725 692 737 672 742 652C734 634 722 616 700 598C692 562 686 526 680 490Z" fill="url(#zv-braco-d-sombra)" />
  </>
)
const PERNAS = (
  <>
    <path d="M356 736C344 760 336 782 332 806C312 797 290 806 285 820C280 836 294 852 312 866C334 884 356 894 370 892C386 890 394 870 404 854C418 830 436 808 464 788C464 770 464 756 464 740C430 739 390 737 356 736Z" fill="url(#zv-perna-e)" />
    <path d="M344.6 761.33C347.88 753.02 351.68 744.64 356 736L464 740L464 788C438.24 806.4 420.94 826.49 407.44 848.28C412 806 388 768 344.6 761.33Z" fill="url(#zv-perna-e-sombra)" />
    <path d="M332 806C342 806 351 812 355 822C348 814 341 810 331 809Z" fill="url(#zv-perna-e-sombra)" />
    <path d="M285 820C298 812 326 829 348 848C369 866 381 886 370 892C356 894 334 884 312 866C294 852 280 836 285 820Z" fill="url(#zv-sola)" />
    <path d="M534 770C544 806 543 850 543 874C543 896 572 901 610 901C640 901 653 895 653 884C652 868 640 858 627 855C636 824 646 790 652 746C612 754 572 762 534 770Z" fill="url(#zv-perna-d)" />
    <path d="M534 770L652 746C649.3 765.8 645.79 783.57 641.93 799.96C592 800 556 830 555 862C554.5 880 558 888 562.25 895.75C550.25 891.75 543 885 543 874C543 850 544 806 534 770Z" fill="url(#zv-perna-d-sombra)" />
    <path d="M590 860C600 850 614 849 627 855L626 858C614 854 602 855 590 860Z" fill="url(#zv-perna-d-sombra)" />
  </>
)
const CORPO = (
  <>
    <path d="M508 262C574 262 634 290 664 344C684 380 689 430 694 476C698 520 712 580 712 634C712 740 620 797 514 797C404 797 312 738 312 630C312 570 326 520 331 470C336 420 338 384 358 346C388 290 446 262 508 262Z" fill="url(#zv-corpo)" />
    <path d="M623.94 298.02C640.13 310.29 653.8 325.64 664 344C684 380 689 430 694 476C698 520 712 580 712 634C712 740 620 797 514 797C411.7 797 324.97 745.97 313.33 651.96C322 712 404 748 498 748C606 748 672 676 671 586C670 500 664 372 623.94 298.02Z" fill="url(#zv-corpo-sombra)" />
    <path d="M428 280C434 310 482 306 512 303C546 309 596 306 601 284C580 268 546 262 508 262C474 262 446 268 428 280Z" fill="url(#zv-corpo-topete)" />
  </>
)
const TOPETE = (
  <g transform="translate(0 -14)">
    <path d="M530 290C520 246 552 206 606 206C634 206 652 222 647 240C643 254 627 255 615 262C601 270 598 280 601 292C592 306 544 308 530 290Z" fill="url(#zv-mecha-3)" />
    <path d="M647 240C643 254 627 255 615 262C601 270 598 280 601 292C596 299 582 303 568 303C560 270 580 240 647 240Z" fill="url(#zv-mecha-3-sombra)" />
    <path d="M474 292C444 240 456 182 516 164C548 155 580 168 579 190C578 207 562 212 552 222C536 238 540 264 554 288C542 306 488 310 474 292Z" fill="url(#zv-mecha-2)" />
    <path d="M579 190C578 207 562 212 552 222C536 238 540 264 554 288C549 296 537 301 523 303C500 256 508 200 579 190Z" fill="url(#zv-mecha-2-sombra)" />
    <path d="M424 290C396 254 408 208 454 200C480 196 500 210 496 226C493 239 480 242 474 252C467 264 474 280 484 294C470 308 438 308 424 290Z" fill="url(#zv-mecha-1)" />
    <path d="M496 226C493 239 480 242 474 252C467 264 474 280 484 294C478 300 469 303 459 304C436 266 446 228 496 226Z" fill="url(#zv-mecha-1-sombra)" />
  </g>
)
const BOLA = (
  <>
    <circle cx="618" cy="138" r="25.5" fill="url(#zv-bola)" />
    <path d="M633 117.400A25.5 25.5 0 1 1 595.5 150C616 156 634 141 633 117.400Z" fill="url(#zv-bola-sombra)" />
    <circle cx="609" cy="128" r="6" fill="#8CCBFF" />
  </>
)
const PLAY = (
  <path d="M463 606C463 591 477 584 490 592L560 632C573 640 573 656 560 664L490 704C477 711 463 705 463 690Z" fill="#E5EFFC" />
)
const OLHOS = (
  <>
    <g className="zvpisca">
      <path d="M396 446C376 424 382 372 427 372C472 372 480 424 459 448.5C440 437 414 437 396 446Z" fill="#12104A" />
      <path d="M430.46 439.73C419.78 438.94 409.03 440.53 399.89 444.24C384 422 390 380.5 427 380.500C452 380.5 464 398 465 414Z" fill="#FFFFFF" />
      <path d="M392.5 407C397 390 409 380.5 427 380.500C444 380.5 456 390 461 402C452 393 441 390 427 390C412 390 401 395 392.5 407Z" fill="#C9DEF8" />
      <path d="M417.85 439.9A30.5 30.5 0 1 1 451.12 444.53C440.67 440.22 428.92 438.78 417.85 439.9Z" fill="url(#zv-iris)" />
      <circle cx="427.5" cy="405.5" r="10.5" fill="#FFFFFF" />
      <circle cx="452" cy="432" r="4.5" fill="#FFFFFF" />
    </g>
    <g className="zvpisca">
      <path d="M627 446C647 424 641 372 596 372C551 372 543 424 564 448.5C583 437 609 437 627 446Z" fill="#12104A" />
      <path d="M592.54 439.73C603.22 438.94 613.97 440.53 623.11 444.24C639 422 633 380.5 596 380.500C571 380.5 559 398 558 414Z" fill="#FFFFFF" />
      <path d="M630.5 407C626 390 614 380.5 596 380.500C579 380.5 567 390 562 402C571 393 582 390 596 390C611 390 622 395 630.5 407Z" fill="#C9DEF8" />
      <path d="M605.15 439.9A30.5 30.5 0 1 0 571.88 444.53C582.33 440.22 594.08 438.78 605.15 439.9Z" fill="url(#zv-iris)" />
      <circle cx="574.5" cy="405.5" r="10.5" fill="#FFFFFF" />
      <circle cx="599" cy="432" r="4.5" fill="#FFFFFF" />
    </g>
  </>
)
const FELIZES = <path d="M388 428C400 388 454 388 466 428M557 428C569 388 623 388 635 428" fill="none" stroke="#12104A" strokeWidth="19" strokeLinecap="round" />
const SOBRANCELHAS = (
  <>
    <path d="M393 344C396 328 424 315 446 317C460 319 459 339 446 338C428 336 414 341 402 349C396 352 391 350 393 344Z" fill="#1E18A8" />
    <path d="M631 337C625 321 602 314 578 324C564 330 568 348 581 345C596 340 609 340 620 344C628 348 634 345 631 337Z" fill="#1E18A8" />
  </>
)
const BOCA = (
  <>
    <path d="M444 494C443 482 450 477 460 478C494 481 530 477 562 468C576 464 584 474 582 490C578 522 548 545 512 544C474 543 447 522 444 494Z" fill="#12104A" />
    <path d="M461 484C500 487 536 482 567 473C562 492 540 501 505 501C478 501 466 495 461 484Z" fill="#FFFFFF" />
    <path d="M480 531C490 518 510 513 528 514C542 515 551 518 557 522C545 535 530 540 512 540C498 540 488 537 480 531Z" fill="#7843F5" />
  </>
)
const BOCAS = {
  sorri: BOCA,
  /** De quem está falando: abre e fecha. */
  fala: <g className="zvfala">{BOCA}</g>,
  /** Sorriso fechado, de quem está concentrado. */
  calma: <path d="M462 492C486 516 540 516 564 490" fill="none" stroke="#12104A" strokeWidth="15" strokeLinecap="round" />,
  /** Admirado. */
  oh: (
    <>
      <ellipse cx="513" cy="508" rx="31" ry="36" fill="#12104A" />
      <ellipse cx="513" cy="527" rx="19" ry="13" fill="#7843F5" />
    </>
  ),
}

/** Um braço até um ponto: a mão em (x, y), dobrando em (cx, cy). */
export type Braco = [x: number, y: number, cx: number, cy: number]
const caminho = (lado: 'e' | 'd', [x, y, cx, cy]: Braco) => `M${lado === 'e' ? 356 : 668} 560Q${cx} ${cy} ${x} ${y}`
/** Na frente do corpo, uma sombra o separa dele. */
export function BracoAte({ lado, b, frente }: { lado: 'e' | 'd'; b: Braco; frente?: boolean }) {
  const d = caminho(lado, b)
  const cor = `url(#zv-b${lado}-f)`
  return (
    <g strokeLinecap="round" fill="none">
      {frente && <path d={d} stroke="#2331B4" strokeOpacity=".5" strokeWidth="84" transform="translate(0 9)" />}
      <path d={d} stroke={cor} strokeWidth="74" />
      <circle cx={b[0]} cy={b[1]} r="47" fill={cor} />
      <circle cx={b[0] - 12} cy={b[1] - 15} r="13" fill="#8CCBFF" opacity=".55" />
    </g>
  )
}

export interface PoseZivo {
  /** O braço da esquerda e o da direita: sem nada, os do desenho (um acena, o outro fica solto); null = nenhum. */
  be?: Braco | null
  bd?: Braco | null
  /** Os braços passam na frente do corpo (segurando algo). */
  frente?: boolean
  boca?: keyof typeof BOCAS
  olhos?: 'abertos' | 'felizes'
  /** Só da cintura para cima. */
  semPernas?: boolean
  /** O braço que acena se mexe. */
  acena?: boolean
  semPlay?: boolean
  /** Por baixo de tudo, entre o corpo e o topete, no lugar do topete, no corpo (embaixo dos braços) e por cima de tudo. */
  atras?: ReactNode
  cabeca?: ReactNode
  chapeu?: ReactNode
  roupa?: ReactNode
  /** Na frente da roupa e atrás dos braços: o que ele segura. */
  segura?: ReactNode
  rosto?: ReactNode
  children?: ReactNode
}

export function Zivo({ be, bd, frente, boca = 'sorri', olhos = 'abertos', semPernas, acena, semPlay, atras, cabeca, chapeu, roupa, segura, rosto, children }: PoseZivo) {
  const bracos = (
    <>
      {be && <BracoAte lado="e" b={be} frente={frente} />}
      {bd && <BracoAte lado="d" b={bd} frente={frente} />}
    </>
  )
  return (
    <>
      {atras}
      {be === undefined && (acena ? <g className="zvacena">{ACENA}</g> : ACENA)}
      {bd === undefined && SOLTO}
      {!frente && bracos}
      {!semPernas && PERNAS}
      {CORPO}
      {!semPlay && PLAY}
      {roupa}
      {cabeca}
      {chapeu ?? TOPETE}
      {BOLA}
      {olhos === 'felizes' ? FELIZES : OLHOS}
      {SOBRANCELHAS}
      {BOCAS[boca]}
      {rosto}
      {segura}
      {frente && bracos}
      {children}
    </>
  )
}

/** Só o Zivo, num quadro próprio. rosto = o busto, para um avatar. */
export function ZivoInteiro({ busto, className, ...pose }: PoseZivo & { busto?: boolean; className?: string }) {
  return (
    <svg className={'zivo ' + (className ?? '')} viewBox={busto ? '282 96 470 470' : '100 80 780 860'} aria-hidden="true">
      <Zivo {...pose} semPernas={busto || pose.semPernas} be={busto && pose.be === undefined ? null : pose.be} bd={busto && pose.bd === undefined ? null : pose.bd} />
    </svg>
  )
}
