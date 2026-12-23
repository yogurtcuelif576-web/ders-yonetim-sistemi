import type { Metadata } from 'next'
import Link from 'next/link'
import { QuizDurumu } from '@/bilesenler/Haftalar'
import { Bos, KalanSure, TeslimZamani } from '@/bilesenler/Parcalar'
import { Sahne } from '@/bilesenler/Sahne'
import { Simge, type SimgeAdi } from '@/bilesenler/Simge'
import { adSoyad, quizDurumu } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { ROL_ADI, type DersOzeti, type Kisi, type Kullanici, type Odev, type Quiz, type TeslimOdevli } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Panel' }

export default async function PanelSayfasi() {
  const profil = await oturumGerekli()
  return (
    <>
      <header className="karsilama">
        <div>
          <h1>Hoş geldiniz, {profil.ad} {profil.soyad}</h1>
          <p>Rolünüz: <strong>{ROL_ADI[profil.rol]}</strong></p>
        </div>
        <Sahne />
      </header>
      {profil.rol === 'ogrenci' && <OgrenciPaneli />}
      {profil.rol === 'ogretmen' && <OgretmenPaneli profil={profil} />}
      {profil.rol === 'yonetici' && <YoneticiPaneli />}
    </>
  )
}

function Sayi({ adres, sayi, ad, simge, renk }: { adres: string; sayi: number | string; ad: string; simge: SimgeAdi; renk: number }) {
  return (
    <Link href={adres} className={`sayi r${renk}`}>
      <strong>{sayi}</strong>
      <span>{ad}</span>
      <Simge ad={simge} />
    </Link>
  )
}

// Sorguların hepsi RLS'ye tabidir: her rol yalnızca görebildiği satırları sayar.

async function OgrenciPaneli() {
  const supabase = await sunucuSupabase()
  const [kayitSonucu, odevSonucu, teslimSonucu, quizSonucu, katilimSonucu] = await Promise.all([
    supabase.from('kayitlar').select('ders_id'),
    supabase
      .from('odevler')
      .select('id, ders_id, baslik, aciklama, son_teslim, ders:dersler(id, kod, ad)')
      .order('son_teslim')
      .overrideTypes<(Odev & { ders: DersOzeti })[], { merge: false }>(),
    supabase.from('teslimler').select('odev_id, puan').overrideTypes<{ odev_id: number; puan: number | null }[], { merge: false }>(),
    supabase
      .from('quizler')
      .select('id, ders_id, hafta, baslik, aciklama, acilis, kapanis, ders:dersler(id, kod, ad)')
      .order('acilis')
      .overrideTypes<(Quiz & { ders: DersOzeti })[], { merge: false }>(),
    supabase.from('quiz_katilimlari').select('quiz_id').overrideTypes<{ quiz_id: number }[], { merge: false }>(),
  ])
  const teslimler = veri(teslimSonucu)
  const teslimEdilen = new Set(teslimler.map((t) => t.odev_id))
  const bekleyen = veri(odevSonucu).filter((o) => !teslimEdilen.has(o.id))
  const katilinan = new Set(veri(katilimSonucu).map((k) => k.quiz_id))
  const acikQuizler = veri(quizSonucu).filter((q) => quizDurumu(q) === 'acik' && !katilinan.has(q.id))
  const puanlar = teslimler.flatMap((t) => (t.puan === null ? [] : [Number(t.puan)]))
  const ortalama = puanlar.length ? Math.round(puanlar.reduce((a, b) => a + b, 0) / puanlar.length) : '–'

  return (
    <>
      <div className="sayilar">
        <Sayi adres="/derslerim" sayi={veri(kayitSonucu).length} ad="Kayıtlı ders" simge="derslerim" renk={3} />
        <Sayi adres="/teslimlerim" sayi={teslimler.length} ad="Teslim" simge="teslim" renk={1} />
        <Sayi adres="/teslimlerim" sayi={ortalama} ad="Puan ortalaması" simge="puan" renk={2} />
      </div>
      {acikQuizler.length > 0 && (
        <section>
          <h2>Açık quizler</h2>
          <ul className="liste">
            {acikQuizler.map((q) => (
              <li key={q.id}>
                <Link href={`/quizler/${q.id}`}>
                  <span><strong>{q.baslik}</strong><span className="soluk">{q.ders.kod} – {q.ders.ad}, {q.hafta}. hafta</span></span>
                  <QuizDurumu quiz={q} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Teslim bekleyen ödevler</h2>
        {bekleyen.length === 0 ? (
          <Bos simge="tamam"><span>Bekleyen ödeviniz yok. <Link href="/dersler">Derslere göz atın</Link></span></Bos>
        ) : (
          <ul className="liste">
            {bekleyen.map((o) => (
              <li key={o.id}>
                <Link href={`/odevler/${o.id}`}>
                  <span><strong>{o.baslik}</strong><span className="soluk">{o.ders.kod} – {o.ders.ad}</span></span>
                  <KalanSure sonTeslim={o.son_teslim} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

async function OgretmenPaneli({ profil }: { profil: Kullanici }) {
  const supabase = await sunucuSupabase()
  const [dersSonucu, kayitSonucu, odevSonucu] = await Promise.all([
    supabase.from('dersler').select('id').eq('ogretmen_id', profil.id),
    supabase.from('kayitlar').select('ogrenci_id'),
    supabase
      .from('odevler')
      .select('id, ders_id, baslik, aciklama, son_teslim, ders:dersler(id, kod, ad), teslimler(puan)')
      .order('son_teslim')
      .overrideTypes<(Odev & { ders: DersOzeti; teslimler: { puan: number | null }[] })[], { merge: false }>(),
  ])
  const odevler = veri(odevSonucu)
  const bekleyen = odevler
    .map((o) => ({ ...o, sayi: o.teslimler.filter((t) => t.puan === null).length }))
    .filter((o) => o.sayi > 0)

  return (
    <>
      <div className="sayilar">
        <Sayi adres="/derslerim" sayi={veri(dersSonucu).length} ad="Verdiğiniz ders" simge="derslerim" renk={3} />
        <Sayi adres="/derslerim" sayi={new Set(veri(kayitSonucu).map((k) => k.ogrenci_id)).size} ad="Öğrenci" simge="kisiler" renk={1} />
        <Sayi adres="/derslerim" sayi={odevler.length} ad="Ödev" simge="odev" renk={2} />
      </div>
      <section>
        <h2>Puan bekleyen teslimler</h2>
        {bekleyen.length === 0 ? (
          <Bos simge="tamam"><span>Puan bekleyen teslim yok. <Link href="/derslerim">Derslerinize gidin</Link></span></Bos>
        ) : (
          <ul className="liste">
            {bekleyen.map((o) => (
              <li key={o.id}>
                <Link href={`/odevler/${o.id}`}>
                  <span><strong>{o.baslik}</strong><span className="soluk">{o.ders.kod} – {o.ders.ad}</span></span>
                  <span className="rozet uyari">{o.sayi} teslim bekliyor</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

async function YoneticiPaneli() {
  const supabase = await sunucuSupabase()
  const say = async (tablo: string) => {
    const { count, error } = await supabase.from(tablo).select('*', { count: 'exact', head: true })
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  const [kullanici, ders, kayit, odev, teslim, sonTeslimler] = await Promise.all([
    say('kullanicilar'),
    say('dersler'),
    say('kayitlar'),
    say('odevler'),
    say('teslimler'),
    supabase
      .from('teslimler')
      .select(
        'id, odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan, teslim_tarihi, ' +
          'ogrenci:kullanicilar(ad, soyad), odev:odevler(id, baslik, son_teslim, ders:dersler(id, kod, ad))',
      )
      .order('teslim_tarihi', { ascending: false })
      .limit(5)
      .overrideTypes<(TeslimOdevli & { ogrenci: Kisi })[], { merge: false }>(),
  ])
  const sonlar = veri(sonTeslimler)

  return (
    <>
      <div className="sayilar">
        <Sayi adres="/yonetim/kullanicilar" sayi={kullanici} ad="Kullanıcı" simge="kisiler" renk={3} />
        <Sayi adres="/dersler" sayi={ders} ad="Ders" simge="kitap" renk={1} />
        <Sayi adres="/yonetim/kayitlar" sayi={kayit} ad="Ders kaydı" simge="kayit" renk={2} />
        <Sayi adres="/yonetim/odevler" sayi={odev} ad="Ödev" simge="odev" renk={4} />
        <Sayi adres="/yonetim/teslimler" sayi={teslim} ad="Teslim" simge="teslim" renk={5} />
      </div>
      <section>
        <h2>Son teslimler</h2>
        {sonlar.length === 0 ? (
          <Bos simge="teslim">Henüz teslim yok.</Bos>
        ) : (
          <ul className="liste">
            {sonlar.map((t) => (
              <li key={t.id}>
                <Link href={`/odevler/${t.odev_id}`}>
                  <span><strong>{adSoyad(t.ogrenci)}</strong><span className="soluk">{t.odev?.ders?.kod} – {t.odev?.baslik}</span></span>
                  <TeslimZamani teslim={t} sonTeslim={t.odev?.son_teslim} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
