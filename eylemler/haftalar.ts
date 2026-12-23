'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { tarihOku } from '@/lib/bicim'
import { hataMetni } from '@/lib/hatalar'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { SLAYT_BUCKET, type EylemSonucu } from '@/lib/tipler'

// Slayt ve quiz eylemleri. Yetki ve kısıtlar veritabanında denetlenir (bkz. eylemler/dersler.ts).

const metin = (form: FormData, alan: string) => String(form.get(alan) ?? '').trim()
const YETKI_YOK: EylemSonucu = { hata: 'Bu işlem için yetkiniz yok.' }

function tamam(basari: string): EylemSonucu {
  revalidatePath('/', 'layout')
  return { basari }
}

export async function slaytSil(form: FormData): Promise<EylemSonucu> {
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('slaytlar')
    .delete()
    .eq('id', metin(form, 'slayt_id'))
    .select('ders_id, dosya_yolu')
  if (error) return { hata: hataMetni(error) }
  if (data.length === 0) return YETKI_YOK
  await supabase.storage.from(SLAYT_BUCKET).remove([data[0].dosya_yolu])
  revalidatePath('/', 'layout')
  redirect(`/dersler/${data[0].ders_id}`)
}

export async function quizEkle(form: FormData): Promise<EylemSonucu> {
  const baslik = metin(form, 'baslik')
  if (!baslik) return { hata: 'Quiz başlığı boş bırakılamaz.' }

  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('quizler')
    .insert({ ders_id: metin(form, 'ders_id'), hafta: metin(form, 'hafta'), baslik, aciklama: metin(form, 'aciklama') })
    .select('id')
    .single()
  if (error) return { hata: hataMetni(error) }
  revalidatePath('/', 'layout')
  redirect(`/quizler/${data.id}`)
}

export async function quizSil(form: FormData): Promise<EylemSonucu> {
  const bagli = 'Quiz silinemedi: Bu quize katılan öğrenciler var.'
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase.from('quizler').delete().eq('id', metin(form, 'quiz_id')).select('ders_id')
  if (error) return { hata: hataMetni(error, { '23503': bagli, '23001': bagli }) }
  if (data.length === 0) return YETKI_YOK
  revalidatePath('/', 'layout')
  redirect(`/dersler/${data[0].ders_id}`)
}

export async function soruEkle(form: FormData): Promise<EylemSonucu> {
  const soru = metin(form, 'soru')
  if (!soru) return { hata: 'Soru metni boş bırakılamaz.' }

  // Boş bırakılan seçenekler atlanır; doğru cevabın sırası kalanlara göre bulunur.
  const secenekler = [1, 2, 3, 4, 5]
    .map((i) => ({ metin: metin(form, `secenek${i}`), dogru: metin(form, 'dogru') === String(i) }))
    .filter((s) => s.metin)
  if (secenekler.length < 2) return { hata: 'En az iki seçenek yazın.' }
  const dogru = secenekler.findIndex((s) => s.dogru) + 1
  if (!dogru) return { hata: 'Doğru cevabı, yanındaki daireye tıklayarak işaretleyin.' }

  const supabase = await sunucuSupabase()
  const { error } = await supabase.rpc('soru_ekle', {
    p_quiz_id: metin(form, 'quiz_id'),
    p_soru: soru,
    p_secenekler: secenekler.map((s) => s.metin),
    p_dogru: dogru,
  })
  if (error) return { hata: hataMetni(error) }
  return tamam('Soru eklendi.')
}

export async function soruSil(form: FormData): Promise<EylemSonucu> {
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase.from('quiz_sorulari').delete().eq('id', metin(form, 'soru_id')).select('id')
  if (error) return { hata: hataMetni(error) }
  if (data.length === 0) return YETKI_YOK
  return tamam('Soru silindi.')
}

async function zamanla(form: FormData, degisiklik: { acilis?: string | null; kapanis?: string | null }, basari: string) {
  const supabase = await sunucuSupabase()
  const { data, error } = await supabase
    .from('quizler')
    .update(degisiklik)
    .eq('id', metin(form, 'quiz_id'))
    .select('id')
  if (error) return { hata: hataMetni(error, { '23514': 'Kapanış, açılıştan sonra olmalıdır.' }) }
  if (data.length === 0) return YETKI_YOK
  return tamam(basari)
}

// Açılış boş bırakılırsa quiz hemen açılır; kapanış boş bırakılırsa elle kapatılana dek açık kalır.
export async function quizAc(form: FormData): Promise<EylemSonucu> {
  const [acilisGirdisi, kapanisGirdisi] = [metin(form, 'acilis'), metin(form, 'kapanis')]
  const simdi = new Date().toISOString()
  const acilis = acilisGirdisi ? tarihOku(acilisGirdisi) : simdi
  const kapanis = kapanisGirdisi ? tarihOku(kapanisGirdisi) : null
  if (!acilis || (kapanisGirdisi && !kapanis)) return { hata: 'Geçerli bir tarih girin.' }
  if (kapanis && kapanis <= simdi) return { hata: 'Kapanış tarihi geçmişte olamaz.' }
  return zamanla(form, { acilis, kapanis }, acilis > simdi ? 'Quizin açılışı planlandı.' : 'Quiz açıldı.')
}

export async function quizPlaniIptal(form: FormData): Promise<EylemSonucu> {
  return zamanla(form, { acilis: null, kapanis: null }, 'Planlanan açılış iptal edildi.')
}

export async function quizKapat(form: FormData): Promise<EylemSonucu> {
  return zamanla(form, { kapanis: new Date().toISOString() }, 'Quiz kapatıldı.')
}

export async function quizYenidenAc(form: FormData): Promise<EylemSonucu> {
  return zamanla(form, { kapanis: null }, 'Quiz yeniden açıldı.')
}

export async function quizGonder(quizId: number, yanitlar: Record<string, number>): Promise<EylemSonucu> {
  const supabase = await sunucuSupabase()
  const { error } = await supabase.rpc('quiz_gonder', { p_quiz_id: quizId, p_yanitlar: yanitlar })
  if (error) {
    return {
      hata: hataMetni(error, {
        '23505': 'Bu quize zaten katıldınız.',
        '42501': 'Bu quizin dersine kayıtlı değilsiniz.',
      }),
    }
  }
  return tamam('Yanıtlarınız kaydedildi.')
}
