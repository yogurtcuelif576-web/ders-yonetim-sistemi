import type { Metadata } from 'next'
import Link from 'next/link'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { DersAlanlari, Tablo } from '@/bilesenler/Parcalar'
import { dersAc } from '@/eylemler/dersler'
import { adSoyad, tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { Ders } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Derslerim' }

const DERS_ALANLARI = 'id, kod, ad, aciklama, ogretmen_id, ogretmen:kullanicilar!dersler_ogretmen_fk(ad, soyad)'

export default async function DerslerimSayfasi() {
  const profil = await oturumGerekli('ogrenci', 'ogretmen')
  const supabase = await sunucuSupabase()

  if (profil.rol === 'ogrenci') {
    const kayitlar = veri(
      await supabase
        .from('kayitlar')
        .select(`kayit_tarihi, ders:dersler(${DERS_ALANLARI})`)
        .eq('ogrenci_id', profil.id)
        .order('kayit_tarihi')
        .overrideTypes<{ kayit_tarihi: string; ders: Ders }[], { merge: false }>(),
    )
    return (
      <>
        <h1>Kayıtlı derslerim</h1>
        <Tablo basliklar={['Kod', 'Ders', 'Öğretmen', 'Kayıt tarihi']} bos="Henüz bir derse kayıtlı değilsiniz.">
          {kayitlar.map(({ ders, kayit_tarihi }) => (
            <tr key={ders.id}>
              <td>{ders.kod}</td>
              <td><Link href={`/dersler/${ders.id}`}>{ders.ad}</Link></td>
              <td>{adSoyad(ders.ogretmen)}</td>
              <td>{tarihYaz(kayit_tarihi)}</td>
            </tr>
          ))}
        </Tablo>
        <p><Link href="/dersler">Bütün derslere bakıp yeni bir derse kaydolun</Link></p>
      </>
    )
  }

  const dersler = veri(
    await supabase
      .from('dersler')
      .select(DERS_ALANLARI)
      .eq('ogretmen_id', profil.id)
      .order('kod')
      .overrideTypes<Ders[], { merge: false }>(),
  )
  return (
    <>
      <h1>Verdiğim dersler</h1>
      <Tablo basliklar={['Kod', 'Ders', 'Açıklama']} bos="Size atanmış ders yok.">
        {dersler.map((ders) => (
          <tr key={ders.id}>
            <td>{ders.kod}</td>
            <td><Link href={`/dersler/${ders.id}`}>{ders.ad}</Link></td>
            <td className="metin">{ders.aciklama}</td>
          </tr>
        ))}
      </Tablo>
      <section>
        <h2>Yeni ders aç</h2>
        <EylemFormu eylem={dersAc} dugme="Dersi aç" temizle>
          <DersAlanlari />
        </EylemFormu>
      </section>
    </>
  )
}
