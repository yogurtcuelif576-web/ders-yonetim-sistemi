// Tarihler veritabanında timestamptz olarak tutulur; ekranda Türkiye saatiyle gösterilir.
const bicim = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Istanbul',
})

export const tarihYaz = (deger: string) => bicim.format(new Date(deger))

// <input type="datetime-local"> değeri Türkiye saati (UTC+3) kabul edilir.
export function tarihOku(girdi: string): string | null {
  const tarih = new Date(`${girdi}+03:00`)
  return Number.isNaN(tarih.getTime()) ? null : tarih.toISOString()
}

export const gecMi = (teslimTarihi: string, sonTeslim: string) =>
  new Date(teslimTarihi) > new Date(sonTeslim)

export function kalanSure(sonTeslim: string) {
  const saat = (new Date(sonTeslim).getTime() - Date.now()) / 3_600_000
  if (saat <= 0) return { metin: 'Süresi geçti', gecti: true, yakin: false }
  const metin = saat < 1 ? '1 saatten az kaldı' : saat < 24 ? `${Math.floor(saat)} saat kaldı` : `${Math.floor(saat / 24)} gün kaldı`
  return { metin, gecti: false, yakin: saat < 72 }
}

// Veritabanındaki ozel.quiz_acik işleviyle aynı kural
export function quizDurumu({ acilis, kapanis }: { acilis: string | null; kapanis: string | null }) {
  const simdi = Date.now()
  if (!acilis) return 'taslak'
  if (new Date(acilis).getTime() > simdi) return 'planli'
  return kapanis && new Date(kapanis).getTime() <= simdi ? 'kapali' : 'acik'
}

export const harfi = (sira: number) => 'ABCDE'[sira]

export const adSoyad = (kisi: { ad: string; soyad: string } | null | undefined) =>
  kisi ? `${kisi.ad} ${kisi.soyad}` : '—'
