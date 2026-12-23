export type Rol = 'ogrenci' | 'ogretmen' | 'yonetici'

export const ROL_ADI: Record<Rol, string> = {
  ogrenci: 'Öğrenci',
  ogretmen: 'Öğretmen',
  yonetici: 'Yönetici',
}

export type Kisi = { ad: string; soyad: string }
export type Kullanici = Kisi & { id: string; rol: Rol }

export type DersOzeti = { id: number; kod: string; ad: string }
export type Ders = DersOzeti & { aciklama: string; ogretmen_id: string; ogretmen: Kisi | null }

export type Kayit = {
  ogrenci_id: string
  ders_id: number
  kayit_tarihi: string
  ogrenci: Kisi | null
  ders: DersOzeti | null
}

export type Odev = {
  id: number
  ders_id: number
  baslik: string
  aciklama: string
  son_teslim: string
}

export type Teslim = {
  id: number
  odev_id: number
  ogrenci_id: string
  metin: string | null
  baglanti: string | null
  dosya_yolu: string | null
  puan: number | null
  teslim_tarihi: string
}

export type TeslimOdevli = Teslim & {
  odev: { id: number; baslik: string; son_teslim: string; ders: DersOzeti | null } | null
}

export const HAFTA_SAYISI = 16 // slaytlar ve quizler tablolarındaki kısıtla aynı

export type Slayt = { id: number; ders_id: number; hafta: number; baslik: string; dosya_yolu: string }

export type Quiz = {
  id: number
  ders_id: number
  hafta: number
  baslik: string
  aciklama: string
  acilis: string | null
  kapanis: string | null
}

export type Soru = { id: number; quiz_id: number; soru: string; secenekler: string[] }

export type Katilim = {
  id: number
  quiz_id: number
  ogrenci_id: string
  puan: number
  katilim_tarihi: string
  yanitlar: { soru_id: number; secilen: number }[]
}

export type EylemSonucu = { hata?: string; basari?: string }

export const DOSYA_BUCKET = 'teslim-dosyalari'
export const SLAYT_BUCKET = 'ders-slaytlari'
export const EN_BUYUK_SLAYT = 50 * 1024 * 1024 // 50 MB, bucket sınırıyla aynı
export const EN_BUYUK_DOSYA = 20 * 1024 * 1024 // 20 MB, bucket sınırıyla aynı
