import type { Metadata } from 'next'
import Link from 'next/link'
import { Puan, Tablo, TeslimIcerigi, TeslimZamani } from '@/bilesenler/Parcalar'
import { tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { DersOzeti, TeslimOdevli } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Teslimlerim' }

export default async function TeslimlerimSayfasi() {
  const profil = await oturumGerekli('ogrenci')
  const supabase = await sunucuSupabase()
  const [teslimSonucu, katilimSonucu] = await Promise.all([
    supabase
      .from('teslimler')
      .select(
        'id, odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan, teslim_tarihi, ' +
          'odev:odevler(id, baslik, son_teslim, ders:dersler(id, kod, ad))',
      )
      .eq('ogrenci_id', profil.id)
      .order('teslim_tarihi', { ascending: false })
      .overrideTypes<TeslimOdevli[], { merge: false }>(),
    supabase
      .from('quiz_katilimlari')
      .select('id, quiz_id, puan, katilim_tarihi, quiz:quizler(baslik, hafta, ders:dersler(id, kod, ad))')
      .eq('ogrenci_id', profil.id)
      .order('katilim_tarihi', { ascending: false })
      .overrideTypes<{ id: number; quiz_id: number; puan: number; katilim_tarihi: string; quiz: { baslik: string; hafta: number; ders: DersOzeti } }[], { merge: false }>(),
  ])
  const teslimler = veri(teslimSonucu)
  const katilimlar = veri(katilimSonucu)

  return (
    <>
      <header className="sayfa-basi">
        <h1>Teslimlerim ve puanlarım</h1>
        <p>Ders kaydınız silinse de teslimleriniz ve puanlarınız burada kalır.</p>
      </header>
      <Tablo basliklar={['Ödev', 'Teslim tarihi', 'İçerik', 'Puan']} bos="Henüz teslim yapmadınız." simge="teslim">
        {teslimler.map((t) => (
          <tr key={t.id}>
            <td>
              <span className="iki-satir">
                <Link href={`/odevler/${t.odev_id}`}><strong>{t.odev?.baslik}</strong></Link>
                <small>{t.odev?.ders?.kod} – {t.odev?.ders?.ad}</small>
              </span>
            </td>
            <td><TeslimZamani teslim={t} sonTeslim={t.odev?.son_teslim} /></td>
            <td><TeslimIcerigi teslim={t} /></td>
            <td><span><Puan puan={t.puan} /></span></td>
          </tr>
        ))}
      </Tablo>
      <section>
        <h2>Quiz sonuçlarım</h2>
        <Tablo basliklar={['Quiz', 'Katılım tarihi', 'Puan']} bos="Henüz bir quize katılmadınız." simge="quiz">
          {katilimlar.map((k) => (
            <tr key={k.id}>
              <td>
                <span className="iki-satir">
                  <Link href={`/quizler/${k.quiz_id}`}><strong>{k.quiz.baslik}</strong></Link>
                  <small>{k.quiz.ders.kod} – {k.quiz.ders.ad}, {k.quiz.hafta}. hafta</small>
                </span>
              </td>
              <td>{tarihYaz(k.katilim_tarihi)}</td>
              <td><span><Puan puan={k.puan} /></span></td>
            </tr>
          ))}
        </Tablo>
      </section>
    </>
  )
}
