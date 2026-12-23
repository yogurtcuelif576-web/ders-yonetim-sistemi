import type { Metadata } from 'next'
import Link from 'next/link'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { KisiAdi, KisiSecimi, Tablo } from '@/bilesenler/Parcalar'
import { kayitSil, ogrenciKaydet } from '@/eylemler/dersler'
import { adSoyad, tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { DersOzeti, Kayit, Kullanici } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Ders kayıtları' }

export default async function KayitlarSayfasi() {
  await oturumGerekli('yonetici')
  const supabase = await sunucuSupabase()
  const [kayitSonucu, ogrenciSonucu, dersSonucu] = await Promise.all([
    supabase
      .from('kayitlar')
      .select(
        'ogrenci_id, ders_id, kayit_tarihi, ' +
          'ogrenci:kullanicilar!kayitlar_ogrenci_fk(ad, soyad), ders:dersler(id, kod, ad)',
      )
      .order('kayit_tarihi', { ascending: false })
      .overrideTypes<Kayit[], { merge: false }>(),
    supabase
      .from('kullanicilar')
      .select('id, ad, soyad, rol')
      .eq('rol', 'ogrenci')
      .order('ad')
      .overrideTypes<Kullanici[], { merge: false }>(),
    supabase.from('dersler').select('id, kod, ad').order('kod').overrideTypes<DersOzeti[], { merge: false }>(),
  ])
  const kayitlar = veri(kayitSonucu)
  const ogrenciler = veri(ogrenciSonucu)
  const dersler = veri(dersSonucu)

  return (
    <>
      <header className="sayfa-basi"><h1>Ders kayıtları</h1></header>
      <Tablo basliklar={['Öğrenci', 'Ders', 'Kayıt tarihi', 'İşlem']} bos="Henüz ders kaydı yok." simge="kayit">
        {kayitlar.map((k) => (
          <tr key={`${k.ogrenci_id}-${k.ders_id}`}>
            <td><KisiAdi ad={adSoyad(k.ogrenci)} /></td>
            <td><Link href={`/dersler/${k.ders_id}`}>{k.ders?.kod} – {k.ders?.ad}</Link></td>
            <td>{tarihYaz(k.kayit_tarihi)}</td>
            <td>
              <EylemFormu
                eylem={kayitSil}
                dugme="Kaydı sil"
                satirIci
                tehlikeli
                onay={`${adSoyad(k.ogrenci)} adlı öğrencinin ${k.ders?.ad} dersindeki kaydı silinsin mi?`}
              >
                <input type="hidden" name="ogrenci_id" value={k.ogrenci_id} />
                <input type="hidden" name="ders_id" value={k.ders_id} />
              </EylemFormu>
            </td>
          </tr>
        ))}
      </Tablo>
      <section className="kutu dar">
        <h2>Öğrenciyi derse kaydet</h2>
        <EylemFormu eylem={ogrenciKaydet} dugme="Derse kaydet" temizle>
          <KisiSecimi ad="ogrenci_id" etiket="Öğrenci" kisiler={ogrenciler} />
          <label>
            Ders
            <select name="ders_id" required defaultValue="">
              <option value="" disabled>Seçin</option>
              {dersler.map((d) => <option key={d.id} value={d.id}>{d.kod} – {d.ad}</option>)}
            </select>
          </label>
        </EylemFormu>
      </section>
    </>
  )
}
