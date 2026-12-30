// As poucas palavras que o próprio desenho escreve nos motions e na abertura ("agora", "Responder", "Seguir"…), em cada idioma da tela
// "Outros idiomas". Ficam prontas aqui: traduzir a tela não precisa pedi-las à IA.

const ORDEM = ['agora', 'Responder', 'Seguir', 'Seguindo', 'Fonte', 'Capítulo', 'ou', 'Edição extra', 'Inscreva-se', 'Inscrito', 'Notícia', 'Mito', 'Verdade', 'letras', 'Cupom nº'] as const
export type PalavraFixa = (typeof ORDEM)[number]

const LINHAS: Record<string, string> = {
  en: 'now|Reply|Follow|Following|Source|Chapter|or|Extra edition|Subscribe|Subscribed|News|Myth|Truth|letters|Coupon No.',
  es: 'ahora|Responder|Seguir|Siguiendo|Fuente|Capítulo|o|Edición extra|Suscríbete|Suscrito|Noticia|Mito|Verdad|letras|Cupón n.º',
  fr: 'maintenant|Répondre|Suivre|Suivi|Source|Chapitre|ou|Édition spéciale|S’abonner|Abonné|Info|Mythe|Vérité|lettres|Coupon n°',
  de: 'jetzt|Antworten|Folgen|Gefolgt|Quelle|Kapitel|oder|Extrablatt|Abonnieren|Abonniert|Nachricht|Mythos|Wahrheit|Buchstaben|Gutschein Nr.',
  it: 'ora|Rispondi|Segui|Segui già|Fonte|Capitolo|o|Edizione straordinaria|Iscriviti|Iscritto|Notizia|Mito|Verità|lettere|Coupon n.',
  ja: 'たった今|返信|フォロー|フォロー中|出典|チャプター|または|号外|チャンネル登録|登録済み|ニュース|誤解|真実|文字|クーポン No.',
  zh: '刚刚|回复|关注|已关注|来源|章节|或|号外|订阅|已订阅|新闻|误区|真相|字|优惠券 No.',
  ko: '방금|답글|팔로우|팔로잉|출처|챕터|또는|호외|구독|구독중|뉴스|오해|진실|글자|쿠폰 No.',
  'pt-PT': 'agora|Responder|Seguir|A seguir|Fonte|Capítulo|ou|Edição extra|Subscrever|Subscrito|Notícia|Mito|Verdade|letras|Cupão n.º',
  nl: 'nu|Reageren|Volgen|Volgend|Bron|Hoofdstuk|of|Extra editie|Abonneren|Geabonneerd|Nieuws|Mythe|Waarheid|letters|Coupon nr.',
  ru: 'сейчас|Ответить|Читать|Читаю|Источник|Глава|или|Экстренный выпуск|Подписаться|Вы подписаны|Новости|Миф|Правда|букв|Купон №',
  uk: 'щойно|Відповісти|Стежити|Ви стежите|Джерело|Розділ|або|Екстрений випуск|Підписатися|Підписано|Новини|Міф|Правда|літер|Купон №',
  pl: 'teraz|Odpowiedz|Obserwuj|Obserwujesz|Źródło|Rozdział|lub|Wydanie specjalne|Subskrybuj|Subskrybujesz|Wiadomości|Mit|Prawda|liter|Kupon nr',
  tr: 'şimdi|Yanıtla|Takip et|Takiptesin|Kaynak|Bölüm|veya|Özel baskı|Abone ol|Abonesin|Haber|Efsane|Gerçek|harf|Kupon No.',
  ar: 'الآن|رد|متابعة|تتابعه|المصدر|الفصل|أو|عدد خاص|اشترك|تم الاشتراك|خبر|خرافة|حقيقة|حروف|قسيمة رقم',
  he: 'עכשיו|תגובה|מעקב|במעקב|מקור|פרק|או|מהדורה מיוחדת|הרשמה|נרשמת|חדשות|מיתוס|אמת|אותיות|קופון מס׳',
  hi: 'अभी|जवाब दें|फ़ॉलो करें|फ़ॉलो किया|स्रोत|अध्याय|या|विशेष संस्करण|सब्सक्राइब करें|सब्सक्राइब किया|समाचार|मिथक|सच|अक्षर|कूपन नं.',
  id: 'baru saja|Balas|Ikuti|Mengikuti|Sumber|Bab|atau|Edisi khusus|Berlangganan|Sudah berlangganan|Berita|Mitos|Fakta|huruf|Kupon No.',
  vi: 'vừa xong|Trả lời|Theo dõi|Đang theo dõi|Nguồn|Chương|hoặc|Số đặc biệt|Đăng ký|Đã đăng ký|Tin tức|Lầm tưởng|Sự thật|chữ cái|Phiếu số',
  th: 'เมื่อครู่|ตอบกลับ|ติดตาม|กำลังติดตาม|ที่มา|บทที่|หรือ|ฉบับพิเศษ|ติดตาม|ติดตามแล้ว|ข่าว|ความเชื่อ|ความจริง|ตัวอักษร|คูปองเลขที่',
  sv: 'nu|Svara|Följ|Följer|Källa|Kapitel|eller|Extraupplaga|Prenumerera|Prenumererar|Nyhet|Myt|Sanning|bokstäver|Kupong nr',
  no: 'nå|Svar|Følg|Følger|Kilde|Kapittel|eller|Ekstrautgave|Abonner|Abonnerer|Nyhet|Myte|Sannhet|bokstaver|Kupong nr.',
  da: 'nu|Svar|Følg|Følger|Kilde|Kapitel|eller|Ekstraudgave|Abonner|Abonnerer|Nyhed|Myte|Sandhed|bogstaver|Kupon nr.',
  fi: 'nyt|Vastaa|Seuraa|Seurataan|Lähde|Luku|tai|Erikoispainos|Tilaa|Tilattu|Uutinen|Myytti|Totuus|kirjainta|Kuponki nro',
  ro: 'acum|Răspunde|Urmărește|Urmărești|Sursa|Capitolul|sau|Ediție specială|Abonează-te|Abonat|Știre|Mit|Adevăr|litere|Cupon nr.',
  cs: 'nyní|Odpovědět|Sledovat|Sledujete|Zdroj|Kapitola|nebo|Zvláštní vydání|Odebírat|Odebíráte|Zpráva|Mýtus|Pravda|písmen|Kupon č.',
  hu: 'most|Válasz|Követés|Követed|Forrás|Fejezet|vagy|Különkiadás|Feliratkozás|Feliratkoztál|Hír|Tévhit|Igazság|betű|Kupon sz.',
  el: 'τώρα|Απάντηση|Ακολούθησε|Ακολουθείς|Πηγή|Κεφάλαιο|ή|Έκτακτη έκδοση|Εγγραφή|Εγγράφηκες|Είδηση|Μύθος|Αλήθεια|γράμματα|Κουπόνι αρ.',
}
/** Os títulos das janelas (nos templates que imitam um programa) ficam em inglês em qualquer outro idioma: "lista.txt" vira "list.txt". */
const JANELAS: Record<string, string> = {
  nota: 'note', lista: 'list', titulo: 'title', capitulo: 'chapter', frase: 'quote', citacao: 'quote', dicionario: 'dictionary', historia: 'story', dado: 'data', grafico: 'chart', texto: 'text', fim: 'end',
  progresso: 'progress', tempo: 'time', busca: 'search', aviso: 'alert', comentario: 'comment', cliente: 'review', enquete: 'poll', perfil: 'profile', local: 'place',
}

/** Sem idioma, ou no português do Brasil, a palavra fica como é. */
export function fixaNo(p: PalavraFixa, id?: string): string {
  const l = id && LINHAS[id]
  return l ? l.split('|')[ORDEM.indexOf(p)] : p
}
export function janelaNo(nome: string, id?: string): string {
  if (!id || id.startsWith('pt')) return nome
  const [a, ...resto] = nome.split('.')
  return [JANELAS[a] ?? a, ...resto].join('.')
}
