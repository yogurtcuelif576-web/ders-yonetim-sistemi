import { cache } from 'react'
import { redirect } from 'next/navigation'
import { sunucuSupabase } from './supabase/sunucu'
import type { Kullanici, Rol } from './tipler'

// Oturumdaki kullanıcının profili. Rol, JWT'den değil her zaman veritabanından okunur.
export const profilGetir = cache(async (): Promise<Kullanici | null> => {
  const supabase = await sunucuSupabase()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return null

  const { data: profil, error } = await supabase
    .from('kullanicilar')
    .select('id, ad, soyad, rol')
    .eq('id', data.claims.sub)
    .maybeSingle<Kullanici>()
  if (error) throw new Error(`Profil okunamadı: ${error.message}`)
  return profil
})

// Korumalı sayfaların ilk satırında çağrılır. Rol verilirse yalnızca o roller girebilir.
export async function oturumGerekli(...roller: Rol[]): Promise<Kullanici> {
  const profil = await profilGetir()
  if (!profil) redirect('/giris')
  if (roller.length > 0 && !roller.includes(profil.rol)) redirect('/yetkisiz')
  return profil
}

// Sorgu sonucunu döndürür; hata varsa sayfanın hata ekranını gösterir.
export function veri<T>(sonuc: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (sonuc.error || sonuc.data === null) throw new Error(sonuc.error?.message ?? 'Veri okunamadı.')
  return sonuc.data as NonNullable<T>
}
