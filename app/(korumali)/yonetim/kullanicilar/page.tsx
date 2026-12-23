import type { Metadata } from 'next'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { KisiAdi, RolRozeti, Tablo } from '@/bilesenler/Parcalar'
import { rolDegistir } from '@/eylemler/dersler'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { ROL_ADI, type Kullanici } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Kullanıcılar' }

export default async function KullanicilarSayfasi() {
  const profil = await oturumGerekli('yonetici')
  const supabase = await sunucuSupabase()
  const kullanicilar = veri(
    await supabase
      .from('kullanicilar')
      .select('id, ad, soyad, rol')
      .order('ad')
      .order('soyad')
      .overrideTypes<Kullanici[], { merge: false }>(),
  )

  return (
    <>
      <header className="sayfa-basi">
        <h1>Kullanıcılar</h1>
        <p>Yeni hesaplar öğrenci rolüyle açılır. Rolü buradan değiştirebilirsiniz.</p>
      </header>
      <Tablo basliklar={['Ad soyad', 'Rol', 'Rolü değiştir']} bos="Kullanıcı yok.">
        {kullanicilar.map((k) => (
          <tr key={k.id}>
            <td><KisiAdi ad={`${k.ad} ${k.soyad}`} /></td>
            <td><span><RolRozeti rol={k.rol} /></span></td>
            <td>
              {k.id === profil.id ? (
                <span className="soluk">Kendi hesabınız</span>
              ) : (
                <EylemFormu eylem={rolDegistir} dugme="Kaydet" satirIci>
                  <input type="hidden" name="kullanici_id" value={k.id} />
                  <select key={k.rol} name="rol" defaultValue={k.rol} aria-label={`${k.ad} ${k.soyad} için rol`}>
                    {Object.entries(ROL_ADI).map(([deger, ad]) => <option key={deger} value={deger}>{ad}</option>)}
                  </select>
                </EylemFormu>
              )}
            </td>
          </tr>
        ))}
      </Tablo>
    </>
  )
}
