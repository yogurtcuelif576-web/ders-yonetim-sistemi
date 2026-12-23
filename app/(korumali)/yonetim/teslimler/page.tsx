import type { Metadata } from 'next'
import Link from 'next/link'
import { puanYaz, Tablo, TeslimIcerigi, TeslimZamani } from '@/bilesenler/Parcalar'
import { adSoyad } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { Kisi, TeslimOdevli } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Teslimler' }

export default async function TeslimlerSayfasi() {
  await oturumGerekli('yonetici')
  const supabase = await sunucuSupabase()
  const teslimler = veri(
    await supabase
      .from('teslimler')
      .select(
        'id, odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan, teslim_tarihi, ' +
          'ogrenci:kullanicilar(ad, soyad), odev:odevler(id, baslik, son_teslim, ders:dersler(id, kod, ad))',
      )
      .order('teslim_tarihi', { ascending: false })
      .overrideTypes<(TeslimOdevli & { ogrenci: Kisi })[], { merge: false }>(),
  )

  return (
    <>
      <h1>Bütün teslimler</h1>
      <Tablo basliklar={['Öğrenci', 'Ders', 'Ödev', 'Teslim tarihi', 'İçerik', 'Puan']} bos="Henüz teslim yok.">
        {teslimler.map((t) => (
          <tr key={t.id}>
            <td>{adSoyad(t.ogrenci)}</td>
            <td>{t.odev?.ders?.kod} – {t.odev?.ders?.ad}</td>
            <td><Link href={`/odevler/${t.odev_id}`}>{t.odev?.baslik}</Link></td>
            <td><TeslimZamani teslim={t} sonTeslim={t.odev?.son_teslim} /></td>
            <td><TeslimIcerigi teslim={t} /></td>
            <td>{puanYaz(t.puan)}</td>
          </tr>
        ))}
      </Tablo>
    </>
  )
}
