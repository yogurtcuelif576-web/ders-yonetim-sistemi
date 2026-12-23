import type { Metadata } from 'next'
import Link from 'next/link'
import { Tablo } from '@/bilesenler/Parcalar'
import { tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { DersOzeti, Odev } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Ödevler' }

export default async function OdevlerSayfasi() {
  await oturumGerekli('yonetici')
  const supabase = await sunucuSupabase()
  const odevler = veri(
    await supabase
      .from('odevler')
      .select('id, ders_id, baslik, aciklama, son_teslim, ders:dersler(id, kod, ad)')
      .order('son_teslim', { ascending: false })
      .overrideTypes<(Odev & { ders: DersOzeti })[], { merge: false }>(),
  )

  return (
    <>
      <h1>Bütün ödevler</h1>
      <Tablo basliklar={['Ders', 'Ödev', 'Son teslim']} bos="Henüz ödev yok.">
        {odevler.map((o) => (
          <tr key={o.id}>
            <td><Link href={`/dersler/${o.ders_id}`}>{o.ders.kod} – {o.ders.ad}</Link></td>
            <td><Link href={`/odevler/${o.id}`}>{o.baslik}</Link></td>
            <td>{tarihYaz(o.son_teslim)}</td>
          </tr>
        ))}
      </Tablo>
    </>
  )
}
