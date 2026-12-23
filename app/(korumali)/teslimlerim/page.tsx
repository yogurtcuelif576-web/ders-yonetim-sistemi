import type { Metadata } from 'next'
import Link from 'next/link'
import { puanYaz, Tablo, TeslimIcerigi, TeslimZamani } from '@/bilesenler/Parcalar'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { TeslimOdevli } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Teslimlerim' }

export default async function TeslimlerimSayfasi() {
  const profil = await oturumGerekli('ogrenci')
  const supabase = await sunucuSupabase()
  const teslimler = veri(
    await supabase
      .from('teslimler')
      .select(
        'id, odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan, teslim_tarihi, ' +
          'odev:odevler(id, baslik, son_teslim, ders:dersler(id, kod, ad))',
      )
      .eq('ogrenci_id', profil.id)
      .order('teslim_tarihi', { ascending: false })
      .overrideTypes<TeslimOdevli[], { merge: false }>(),
  )

  return (
    <>
      <h1>Teslimlerim ve puanlarım</h1>
      <p className="soluk">Ders kaydınız silinse de teslimleriniz ve puanlarınız burada kalır.</p>
      <Tablo basliklar={['Ders', 'Ödev', 'Teslim tarihi', 'İçerik', 'Puan']} bos="Henüz teslim yapmadınız.">
        {teslimler.map((t) => (
          <tr key={t.id}>
            <td>{t.odev?.ders?.kod} – {t.odev?.ders?.ad}</td>
            <td><Link href={`/odevler/${t.odev_id}`}>{t.odev?.baslik}</Link></td>
            <td><TeslimZamani teslim={t} sonTeslim={t.odev?.son_teslim} /></td>
            <td><TeslimIcerigi teslim={t} /></td>
            <td><strong>{puanYaz(t.puan)}</strong></td>
          </tr>
        ))}
      </Tablo>
    </>
  )
}
