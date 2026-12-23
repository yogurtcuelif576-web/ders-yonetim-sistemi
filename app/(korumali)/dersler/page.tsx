import type { Metadata } from 'next'
import Link from 'next/link'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { DersAlanlari, KisiSecimi, Tablo } from '@/bilesenler/Parcalar'
import { dersAc, derseKaydol } from '@/eylemler/dersler'
import { adSoyad } from '@/lib/bicim'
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
      <h1>Bütün dersler</h1>
      <Tablo
        basliklar={ogrenci ? ['Kod', 'Ders', 'Öğretmen', 'Kayıt'] : ['Kod', 'Ders', 'Öğretmen']}
        bos="Henüz ders açılmamış."
      >
        {dersler.map((ders) => (
          <tr key={ders.id}>
            <td>{ders.kod}</td>
            <td><Link href={`/dersler/${ders.id}`}>{ders.ad}</Link></td>
            <td>{adSoyad(ders.ogretmen)}</td>
            {ogrenci && (
              <td>
                {kayitli.has(ders.id) && <span className="rozet olumlu">Kayıtlısınız</span>}
                <EylemFormu eylem={derseKaydol} dugme="Derse kaydol" satirIci>
                  <input type="hidden" name="ders_id" value={ders.id} />
                </EylemFormu>
              </td>
            )}
          </tr>
        ))}
      </Tablo>

      {profil.rol === 'yonetici' && (
        <section>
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
