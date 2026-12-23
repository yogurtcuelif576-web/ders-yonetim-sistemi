'use server'

import { revalidatePath } from 'next/cache'
import { tarihOku } from '@/lib/bicim'
import { hataMetni } from '@/lib/hatalar'
import { oturumGerekli } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { EylemSonucu } from '@/lib/tipler'

// Buradaki eylemler yalnızca isteği iletir; yetki ve kısıt denetimi veritabanında
// yapılır. Reddedilen işlemin nedeni hata kodundan okunup kullanıcıya bildirilir.

const metin = (form: FormData, alan: string) => String(form.get(alan) ?? '').trim()
const YETKI_YOK: EylemSonucu = { hata: 'Bu işlem için yetkiniz yok.' }
const OGRETMEN_DEGIL = 'Derse yalnızca öğretmen rolündeki bir kullanıcı atanabilir.'

function tamam(basari: string): EylemSonucu {
  revalidatePath('/', 'layout')
  return { basari }
}

export async function dersAc(form: FormData): Promise<EylemSonucu> {
  const profil = await oturumGerekli()
  const kod = metin(form, 'kod')
  const ad = metin(form, 'ad')
  const ogretmen_id = profil.rol === 'yonetici' ? metin(form, 'ogretmen_id') : profil.id
  if (!kod || !ad) return { hata: 'Ders kodu ve adı boş bırakılamaz.' }
  if (!ogretmen_id) return { hata: 'Derse bir öğretmen atayın.' }

  const supabase = await sunucuSupabase()
  const { error } = await supabase
    .from('dersler')
    .insert({ kod, ad, aciklama: metin(form, 'aciklama'), ogretmen_id })
  if (error) return { hata: hataMetni(error, { '23503': OGRETMEN_DEGIL }) }
  return tamam('Ders açıldı.')
}

export async function dersGuncelle(form: FormData): Promise<EylemSonucu> {
  const kod = metin(form, 'kod')
  const ad = metin(form, 'ad')
  if (!kod || !ad) return { hata: 'Ders kodu ve adı boş bırakılamaz.' }

  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('dersler')
    .update({ kod, ad, aciklama: metin(form, 'aciklama') })
    .eq('id', metin(form, 'ders_id'))
    .select('id')
  if (error) return { hata: hataMetni(error) }
  if (data.length === 0) return YETKI_YOK
  return tamam('Ders bilgileri güncellendi.')
}

export async function ogretmenAta(form: FormData): Promise<EylemSonucu> {
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('dersler')
    .update({ ogretmen_id: metin(form, 'ogretmen_id') })
    .eq('id', metin(form, 'ders_id'))
    .select('id')
  if (error) return { hata: hataMetni(error, { '23503': OGRETMEN_DEGIL }) }
  if (data.length === 0) return YETKI_YOK
  return tamam('Dersin öğretmeni değiştirildi.')
}

export async function derseKaydol(form: FormData): Promise<EylemSonucu> {
  const profil = await oturumGerekli()
  const supabase = await sunucuSupabase()
  const { error } = await supabase
    .from('kayitlar')
    .insert({ ogrenci_id: profil.id, ders_id: metin(form, 'ders_id') })
  if (error) {
    return { hata: hataMetni(error, { '23505': 'Kayıt yapılmadı: Bu derse zaten kayıtlısınız.' }) }
  }
  return tamam('Derse kaydoldunuz.')
}

export async function ogrenciKaydet(form: FormData): Promise<EylemSonucu> {
  const ogrenci_id = metin(form, 'ogrenci_id')
  const ders_id = metin(form, 'ders_id')
  if (!ogrenci_id || !ders_id) return { hata: 'Öğrenci ve ders seçin.' }

  const supabase = await sunucuSupabase()
  const { error } = await supabase.from('kayitlar').insert({ ogrenci_id, ders_id })
  if (error) {
    return {
      hata: hataMetni(error, {
        '23505': 'Kayıt yapılmadı: Öğrenci bu derse zaten kayıtlı.',
        '42501': 'Kayıt yapılmadı: Yalnızca yönetici, öğrenci rolündeki bir kullanıcıyı derse kaydedebilir.',
      }),
    }
  }
  return tamam('Öğrenci derse kaydedildi.')
}

export async function kayitSil(form: FormData): Promise<EylemSonucu> {
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('kayitlar')
    .delete()
    .eq('ogrenci_id', metin(form, 'ogrenci_id'))
    .eq('ders_id', metin(form, 'ders_id'))
    .select('ders_id')
  if (error) return { hata: hataMetni(error) }
  if (data.length === 0) return YETKI_YOK
  return tamam('Ders kaydı silindi.')
}

export async function odevEkle(form: FormData): Promise<EylemSonucu> {
  const baslik = metin(form, 'baslik')
  const son_teslim = tarihOku(metin(form, 'son_teslim'))
  if (!baslik) return { hata: 'Ödev başlığı boş bırakılamaz.' }
  if (!son_teslim) return { hata: 'Geçerli bir son teslim tarihi girin.' }

  const supabase = await sunucuSupabase()
  const { error } = await supabase
    .from('odevler')
    .insert({ ders_id: metin(form, 'ders_id'), baslik, aciklama: metin(form, 'aciklama'), son_teslim })
  if (error) return { hata: hataMetni(error) }
  return tamam('Ödev eklendi.')
}

export async function puanVer(form: FormData): Promise<EylemSonucu> {
  const girdi = metin(form, 'puan').replace(',', '.')
  const puan = Number(girdi)
  if (!girdi || !(puan >= 0 && puan <= 100)) return { hata: 'Puan 0 ile 100 arasında olmalıdır.' }

  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('teslimler')
    .update({ puan })
    .eq('id', metin(form, 'teslim_id'))
    .select('id')
  if (error) return { hata: hataMetni(error, { '23514': 'Puan 0 ile 100 arasında olmalıdır.' }) }
  if (data.length === 0) return YETKI_YOK
  return tamam('Puan kaydedildi.')
}

export async function rolDegistir(form: FormData): Promise<EylemSonucu> {
  const bagli =
    'Rol değiştirilemedi: Bu öğretmene atanmış dersler var ve her dersin bir öğretmeni olmalıdır. ' +
    'Önce derslerine başka bir öğretmen atayın.'
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('kullanicilar')
    .update({ rol: metin(form, 'rol') })
    .eq('id', metin(form, 'kullanici_id'))
    .select('id')
  if (error) return { hata: hataMetni(error, { '23503': bagli, '23001': bagli }) }
  if (data.length === 0) return YETKI_YOK
  return tamam('Rol değiştirildi.')
}
