import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { renk } from '@/bilesenler/Parcalar'
import { Simge } from '@/bilesenler/Simge'
import { SlaytGosterici } from '@/bilesenler/SlaytGosterici'
import { slaytSil } from '@/eylemler/haftalar'
import { uzantisi } from '@/lib/dosya'
import { oturumGerekli } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { SLAYT_BUCKET, type DersOzeti, type Slayt } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Slayt' }

export default async function SlaytSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const profil = await oturumGerekli()
  const { id } = await params
  if (!/^\d{1,15}$/.test(id)) notFound()
  const supabase = await sunucuSupabase()

  const { data: slayt, error } = await supabase
    .from('slaytlar')
    .select('id, ders_id, hafta, baslik, dosya_yolu, ders:dersler(id, kod, ad)')
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<Slayt & { ders: DersOzeti }, { merge: false }>()
  if (error) throw new Error(error.message)
  if (!slayt) notFound()

  const pdf = uzantisi(slayt.dosya_yolu) === 'pdf'
  const { data: imzali } = pdf
    ? await supabase.storage.from(SLAYT_BUCKET).createSignedUrl(slayt.dosya_yolu, 3600)
    : { data: null }

  return (
    <>
      <header className={`ders-basi ${renk(slayt.ders.id)}`}>
        <Link href={`/dersler/${slayt.ders.id}`} className="geri"><Simge ad="geri" />{slayt.ders.kod} – {slayt.ders.ad}</Link>
        <h1>{slayt.baslik}</h1>
        <p>{slayt.hafta}. hafta slaytı</p>
      </header>

      <section>
        {pdf && imzali && <SlaytGosterici adres={imzali.signedUrl} baslik={slayt.baslik} />}
        {pdf && !imzali && <p role="alert" className="ileti hata"><Simge ad="uyari" />Slayt dosyası bulunamadı.</p>}
        <div className="slayt-alti">
          <a className="dosya" href={`/slaytlar/${slayt.id}/dosya`} target="_blank" rel="noopener">
            <Simge ad="dosya" />{pdf ? 'PDF dosyasını yeni sekmede aç' : 'PowerPoint dosyasını indir'}
          </a>
          {profil.rol === 'ogretmen' && (
            <EylemFormu eylem={slaytSil} dugme="Slaytı sil" satirIci tehlikeli onay={`“${slayt.baslik}” slaytı silinsin mi?`}>
              <input type="hidden" name="slayt_id" value={slayt.id} />
            </EylemFormu>
          )}
        </div>
      </section>
    </>
  )
}
