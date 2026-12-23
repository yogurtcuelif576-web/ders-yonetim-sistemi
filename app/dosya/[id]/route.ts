import { NextResponse, type NextRequest } from 'next/server'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { DOSYA_BUCKET } from '@/lib/tipler'

// Teslim dosyasını kısa ömürlü (60 sn) imzalı adresle açar. Hem teslim satırı hem de
// dosya, kullanıcının kendi oturumuyla istendiği için RLS politikalarına tabidir.
export async function GET(_istek: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await sunucuSupabase()
  const { data: teslim } = /^\d{1,15}$/.test(id)
    ? await supabase.from('teslimler').select('dosya_yolu').eq('id', id).maybeSingle<{ dosya_yolu: string | null }>()
    : { data: null }

  if (teslim?.dosya_yolu) {
    const { data } = await supabase.storage.from(DOSYA_BUCKET).createSignedUrl(teslim.dosya_yolu, 60)
    if (data) return NextResponse.redirect(data.signedUrl)
  }
  return new NextResponse('Dosya bulunamadı veya bu dosyayı görme yetkiniz yok.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
