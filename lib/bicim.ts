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

export const adSoyad = (kisi: { ad: string; soyad: string } | null | undefined) =>
  kisi ? `${kisi.ad} ${kisi.soyad}` : '—'
