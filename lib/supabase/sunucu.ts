import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseOrtami } from './ortam'

// Sunucu bileşenleri, sunucu eylemleri ve route handler'lar için Supabase istemcisi.
// Oturumdaki kullanıcının kimliğiyle çalışır; bütün sorgular RLS'ye tabidir.
export async function sunucuSupabase() {
  const { url, anahtar } = supabaseOrtami()
  const cerezler = await cookies()
  return createServerClient(url, anahtar, {
    cookies: {
      getAll: () => cerezler.getAll(),
      setAll: (yeniler) => {
        try {
          yeniler.forEach(({ name, value, options }) => cerezler.set(name, value, options))
        } catch {
          // Sunucu bileşenleri çerez yazamaz; oturumu proxy.ts yeniler.
        }
      },
    },
  })
}
