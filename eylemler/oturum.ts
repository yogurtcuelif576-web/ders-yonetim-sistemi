'use server'

import { redirect } from 'next/navigation'
import { authHataMetni } from '@/lib/hatalar'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { EylemSonucu } from '@/lib/tipler'

export async function hesapAc(form: FormData): Promise<EylemSonucu> {
  const ad = String(form.get('ad') ?? '').trim()
  const soyad = String(form.get('soyad') ?? '').trim()
  const email = String(form.get('eposta') ?? '').trim()
  const password = String(form.get('sifre') ?? '')
  if (!ad || !soyad || !email || !password) return { hata: 'Bütün alanları doldurun.' }

  const supabase = await sunucuSupabase()
  // Profil satırını istemci değil, auth.users üzerindeki tetikleyici oluşturur.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { ad, soyad } },
  })
  if (error) return { hata: authHataMetni(error) }
  if (data.session) redirect('/panel')
  if (data.user?.identities?.length === 0) return { hata: 'Bu e-posta adresiyle zaten bir hesap var.' }
  return { basari: 'Hesabınız açıldı. E-posta adresinize gelen bağlantıyı onayladıktan sonra oturum açabilirsiniz.' }
}

export async function girisYap(form: FormData): Promise<EylemSonucu> {
  const email = String(form.get('eposta') ?? '').trim()
  const password = String(form.get('sifre') ?? '')
  if (!email || !password) return { hata: 'E-posta adresinizi ve şifrenizi girin.' }

  const supabase = await sunucuSupabase()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { hata: authHataMetni(error) }
  redirect('/panel')
}

export async function cikisYap() {
  const supabase = await sunucuSupabase()
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/giris')
}
