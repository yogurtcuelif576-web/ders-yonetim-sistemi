import type { Metadata } from 'next'
import Link from 'next/link'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { Bos, DersAlanlari, DersKitabi } from '@/bilesenler/Parcalar'
import { dersAc } from '@/eylemler/dersler'
import { tarihYaz } from '@/lib/bicim'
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
        <header className="sayfa-basi">
          <h1>Kayıtlı derslerim</h1>
          <p>Ödevlerini görmek için dersi açın. <Link href="/dersler">Yeni bir derse kaydolun</Link></p>
        </header>
        {kayitlar.length === 0 ? (
          <Bos>Henüz bir derse kayıtlı değilsiniz.</Bos>
        ) : (
          <div className="raf">
            {kayitlar.map(({ ders, kayit_tarihi }, i) => (
              <DersKitabi key={ders.id} ders={ders} sira={i}>
                <span className="soluk">Kayıt: {tarihYaz(kayit_tarihi)}</span>
              </DersKitabi>
            ))}
          </div>
        )}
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
      <header className="sayfa-basi">
        <h1>Verdiğim dersler</h1>
        <p>Ödev eklemek, öğrencileri görmek ve ders bilgilerini güncellemek için dersi açın.</p>
      </header>
      {dersler.length === 0 ? (
        <Bos>Size atanmış ders yok.</Bos>
      ) : (
        <div className="raf">
          {dersler.map((ders, i) => <DersKitabi key={ders.id} ders={ders} sira={i} />)}
        </div>
      )}
      <section className="kutu dar">
        <h2>Yeni ders aç</h2>
        <EylemFormu eylem={dersAc} dugme="Dersi aç" temizle>
          <DersAlanlari />
        </EylemFormu>
      </section>
    </>
  )
}
