import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { DersAlanlari, KalanSure, KisiAdi, KisiSecimi, renk, Tablo } from '@/bilesenler/Parcalar'
import { Simge } from '@/bilesenler/Simge'
import { dersGuncelle, derseKaydol, kayitSil, odevEkle, ogrenciKaydet, ogretmenAta } from '@/eylemler/dersler'
import { adSoyad, tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { Ders, Kayit, Kullanici, Odev } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Ders' }

export default async function DersSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const profil = await oturumGerekli()
  const { id } = await params
  if (!/^\d{1,15}$/.test(id)) notFound()
  const supabase = await sunucuSupabase()

  const { data: ders, error } = await supabase
    .from('dersler')
    .select('id, kod, ad, aciklama, ogretmen_id, ogretmen:kullanicilar!dersler_ogretmen_fk(ad, soyad)')
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<Ders, { merge: false }>()
  if (error) throw new Error(error.message)
  if (!ders) notFound()

  const yonetici = profil.rol === 'yonetici'
  const dersinOgretmeni = profil.rol === 'ogretmen' && ders.ogretmen_id === profil.id
  const ogrenci = profil.rol === 'ogrenci'

  // Her sorgu RLS'ye tabidir: kullanıcı yalnızca görmeye yetkili olduğu satırları alır.
  const [kayitSonucu, odevSonucu, kullaniciSonucu] = await Promise.all([
    supabase
      .from('kayitlar')
      .select('ogrenci_id, ders_id, kayit_tarihi, ogrenci:kullanicilar!kayitlar_ogrenci_fk(ad, soyad)')
      .eq('ders_id', id)
      .order('kayit_tarihi')
      .overrideTypes<Kayit[], { merge: false }>(),
    supabase
      .from('odevler')
      .select('id, ders_id, baslik, aciklama, son_teslim')
      .eq('ders_id', id)
      .order('son_teslim')
      .overrideTypes<Odev[], { merge: false }>(),
    supabase
      .from('kullanicilar')
      .select('id, ad, soyad, rol')
      .order('ad')
      .overrideTypes<Kullanici[], { merge: false }>(),
  ])
  const kayitlar = veri(kayitSonucu)
  const odevler = veri(odevSonucu)
  const kullanicilar = veri(kullaniciSonucu)
  const kayitli = ogrenci && kayitlar.length > 0

  return (
    <>
      <header className={`ders-basi ${renk(ders.id)}`}>
        <Link href="/dersler" className="geri"><Simge ad="geri" />Bütün dersler</Link>
        <h1>{ders.kod} – {ders.ad}</h1>
        <p>Öğretmen: <strong>{adSoyad(ders.ogretmen)}</strong></p>
        {ders.aciklama && <p className="metin">{ders.aciklama}</p>}
      </header>

      <div className="iki-sutun">
        <div>
          {(yonetici || dersinOgretmeni || kayitli || odevler.length > 0) && (
            <section>
              <h2>Ödevler</h2>
              <Tablo basliklar={['Ödev', 'Son teslim', 'Durum']} bos="Bu derste henüz ödev yok." simge="odev">
                {odevler.map((odev) => (
                  <tr key={odev.id}>
                    <td><Link href={`/odevler/${odev.id}`}><strong>{odev.baslik}</strong></Link></td>
                    <td>{tarihYaz(odev.son_teslim)}</td>
                    <td><span><KalanSure sonTeslim={odev.son_teslim} /></span></td>
                  </tr>
                ))}
              </Tablo>
            </section>
          )}

          {(yonetici || dersinOgretmeni) && (
            <section>
              <h2>Kayıtlı öğrenciler</h2>
              <Tablo
                basliklar={yonetici ? ['Öğrenci', 'Kayıt tarihi', 'İşlem'] : ['Öğrenci', 'Kayıt tarihi']}
                bos="Bu derse kayıtlı öğrenci yok."
                simge="kisiler"
              >
                {kayitlar.map((kayit) => (
                  <tr key={kayit.ogrenci_id}>
                    <td><KisiAdi ad={adSoyad(kayit.ogrenci)} /></td>
                    <td>{tarihYaz(kayit.kayit_tarihi)}</td>
                    {yonetici && (
                      <td>
                        <EylemFormu
                          eylem={kayitSil}
                          dugme="Kaydı sil"
                          satirIci
                          tehlikeli
                          onay={`${adSoyad(kayit.ogrenci)} adlı öğrencinin bu dersteki kaydı silinsin mi?`}
                        >
                          <input type="hidden" name="ogrenci_id" value={kayit.ogrenci_id} />
                          <input type="hidden" name="ders_id" value={kayit.ders_id} />
                        </EylemFormu>
                      </td>
                    )}
                  </tr>
                ))}
              </Tablo>
            </section>
          )}

          {!yonetici && !dersinOgretmeni && !kayitli && odevler.length === 0 && (
            <p className="soluk">
              {ogrenci ? 'Ödevleri görmek için derse kaydolun.' : 'Bu dersin ödevlerini ve öğrencilerini yalnızca dersin öğretmeni görür.'}
            </p>
          )}
        </div>

        <aside>
          {ogrenci && (
            <section className="kutu">
              <h2>Kayıt durumu</h2>
              {kayitli ? (
                <span className="rozet olumlu"><Simge ad="tamam" />Bu derse kayıtlısınız</span>
              ) : (
                <>
                  <p>Bu derse kayıtlı değilsiniz.</p>
                  <EylemFormu eylem={derseKaydol} dugme="Derse kaydol" satirIci>
                    <input type="hidden" name="ders_id" value={ders.id} />
                  </EylemFormu>
                </>
              )}
            </section>
          )}

          {dersinOgretmeni && (
            <>
              <section className="kutu">
                <h2>Ödev ekle</h2>
                <EylemFormu eylem={odevEkle} dugme="Ödevi ekle" temizle>
                  <input type="hidden" name="ders_id" value={ders.id} />
                  <label>Başlık<input name="baslik" required maxLength={200} /></label>
                  <label>Açıklama<textarea name="aciklama" rows={4} /></label>
                  <label>Son teslim tarihi<input name="son_teslim" type="datetime-local" required /></label>
                </EylemFormu>
              </section>
              <section className="kutu">
                <h2>Ders bilgilerini güncelle</h2>
                <EylemFormu eylem={dersGuncelle} dugme="Güncelle">
                  <input type="hidden" name="ders_id" value={ders.id} />
                  <DersAlanlari kod={ders.kod} ad={ders.ad} aciklama={ders.aciklama} />
                </EylemFormu>
              </section>
            </>
          )}

          {yonetici && (
            <>
              <section className="kutu">
                <h2>Öğrenci kaydet</h2>
                <EylemFormu eylem={ogrenciKaydet} dugme="Derse kaydet" temizle>
                  <input type="hidden" name="ders_id" value={ders.id} />
                  <KisiSecimi ad="ogrenci_id" etiket="Öğrenci" kisiler={kullanicilar.filter((k) => k.rol === 'ogrenci')} />
                </EylemFormu>
              </section>
              <section className="kutu">
                <h2>Dersin öğretmenini değiştir</h2>
                <EylemFormu eylem={ogretmenAta} dugme="Öğretmeni ata">
                  <input type="hidden" name="ders_id" value={ders.id} />
                  <KisiSecimi
                    key={ders.ogretmen_id}
                    ad="ogretmen_id"
                    etiket="Öğretmen"
                    kisiler={kullanicilar.filter((k) => k.rol === 'ogretmen')}
                    secili={ders.ogretmen_id}
                  />
                </EylemFormu>
              </section>
            </>
          )}
        </aside>
      </div>
    </>
  )
}
