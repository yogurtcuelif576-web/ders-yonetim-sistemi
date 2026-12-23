import type { Metadata } from 'next'
import Link from 'next/link'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { Bos, DersAlanlari, DersKitabi, KisiSecimi } from '@/bilesenler/Parcalar'
import { Simge } from '@/bilesenler/Simge'
import { dersAc, derseKaydol } from '@/eylemler/dersler'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { Ders, Kullanici } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Dersler' }

export default async function DerslerSayfasi() {
  const profil = await oturumGerekli()
  const supabase = await sunucuSupabase()
  const ogrenci = profil.rol === 'ogrenci'

  const dersler = veri(
    await supabase
      .from('dersler')
      .select('id, kod, ad, aciklama, ogretmen_id, ogretmen:kullanicilar!dersler_ogretmen_fk(ad, soyad)')
      .order('kod')
      .order('id')
      .overrideTypes<Ders[], { merge: false }>(),
  )
  const kayitli = new Set(
    ogrenci
      ? veri(await supabase.from('kayitlar').select('ders_id').overrideTypes<{ ders_id: number }[], { merge: false }>())
          .map((k) => k.ders_id)
      : [],
  )
  const ogretmenler =
    profil.rol === 'yonetici'
      ? veri(
          await supabase
            .from('kullanicilar')
            .select('id, ad, soyad, rol')
            .eq('rol', 'ogretmen')
            .order('ad')
            .overrideTypes<Kullanici[], { merge: false }>(),
        )
      : []

  return (
    <>
      <header className="sayfa-basi">
        <h1>Bütün dersler</h1>
        <p>{ogrenci ? 'Bir dersi incelemek için kitabını açın, dilediğinize hemen kaydolun.' : 'Bir dersi açmak için kitabına tıklayın.'}</p>
      </header>
      {dersler.length === 0 ? (
        <Bos>Henüz ders açılmamış.</Bos>
      ) : (
        <div className="raf">
          {dersler.map((ders, i) => (
            <DersKitabi key={ders.id} ders={ders} sira={i}>
              {ogrenci && (
                <>
                  {kayitli.has(ders.id) && <span className="rozet olumlu"><Simge ad="tamam" />Kayıtlısınız</span>}
                  <EylemFormu eylem={derseKaydol} dugme="Derse kaydol" satirIci sade={kayitli.has(ders.id)}>
                    <input type="hidden" name="ders_id" value={ders.id} />
                  </EylemFormu>
                </>
              )}
            </DersKitabi>
          ))}
        </div>
      )}

      {profil.rol === 'yonetici' && (
        <section className="kutu dar">
          <h2>Yeni ders aç</h2>
          {ogretmenler.length === 0 ? (
            <p className="soluk">
              Ders açabilmek için önce <Link href="/yonetim/kullanicilar">Kullanıcılar</Link> sayfasından bir kullanıcıya
              öğretmen rolü verin.
            </p>
          ) : (
            <EylemFormu eylem={dersAc} dugme="Dersi aç" temizle>
              <DersAlanlari />
              <KisiSecimi ad="ogretmen_id" etiket="Öğretmen" kisiler={ogretmenler} />
            </EylemFormu>
          )}
        </section>
      )}
    </>
  )
}
