import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseOrtami } from '@/lib/supabase/ortam'

const HERKESE_ACIK = ['/', '/giris', '/hesap-ac']

// Her istekte oturumu yeniler; oturum açmamış kullanıcıyı giriş sayfasına yönlendirir.
// Rol denetimi sayfalarda (oturumGerekli), asıl yetki denetimi veritabanında (RLS) yapılır.
export async function proxy(istek: NextRequest) {
  let yanit = NextResponse.next({ request: istek })
  const { url, anahtar } = supabaseOrtami()

  const supabase = createServerClient(url, anahtar, {
    cookies: {
      getAll: () => istek.cookies.getAll(),
      setAll: (yeniler) => {
        yeniler.forEach(({ name, value }) => istek.cookies.set(name, value))
        yanit = NextResponse.next({ request: istek })
        yeniler.forEach(({ name, value, options }) => yanit.cookies.set(name, value, options))
        yanit.headers.set('Cache-Control', 'private, no-store')
      },
    },
  })

  const { data } = await supabase.auth.getClaims()

  if (!data?.claims && !HERKESE_ACIK.includes(istek.nextUrl.pathname)) {
    const yonlendirme = NextResponse.redirect(new URL('/giris', istek.url))
    yanit.cookies.getAll().forEach((cerez) => yonlendirme.cookies.set(cerez))
    return yonlendirme
  }
  return yanit
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
}
