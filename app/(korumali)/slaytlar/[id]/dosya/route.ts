import { NextResponse, type NextRequest } from 'next/server'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { SLAYT_BUCKET } from '@/lib/tipler'

// Slayt dosyasını kısa ömürlü (60 sn) imzalı adresle açar (bkz. app/dosya/[id]/route.ts).
export async function GET(_istek: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await sunucuSupabase()
  const { data: slayt } = /^\d{1,15}$/.test(id)
    ? await supabase.from('slaytlar').select('dosya_yolu').eq('id', id).maybeSingle<{ dosya_yolu: string }>()
    : { data: null }

  if (slayt) {
    const { data } = await supabase.storage.from(SLAYT_BUCKET).createSignedUrl(slayt.dosya_yolu, 60)
    if (data) return NextResponse.redirect(data.signedUrl)
  }
  return new NextResponse('Slayt bulunamadı veya bu slaytı görme yetkiniz yok.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
