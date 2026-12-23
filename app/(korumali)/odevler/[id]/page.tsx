import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { KalanSure, KisiAdi, Puan, renk, Tablo, TeslimIcerigi, TeslimZamani } from '@/bilesenler/Parcalar'
import { Simge } from '@/bilesenler/Simge'
import { DosyaTamamla, TeslimFormu } from '@/bilesenler/TeslimFormu'
import { puanVer } from '@/eylemler/dersler'
import { tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import { DOSYA_BUCKET, type DersOzeti, type Kisi, type Odev, type Teslim } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Ödev' }

const TESLIM_ALANLARI = 'id, odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan, teslim_tarihi'

export default async function OdevSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const profil = await oturumGerekli()
  const { id } = await params
  if (!/^\d{1,15}$/.test(id)) notFound()
  const supabase = await sunucuSupabase()

  // Kullanıcının görmeye yetkisi olmayan ödev RLS nedeniyle hiç dönmez.
  const { data: odev, error } = await supabase
    .from('odevler')
    .select('id, ders_id, baslik, aciklama, son_teslim, ders:dersler(id, kod, ad)')
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<Odev & { ders: DersOzeti }, { merge: false }>()
  if (error) throw new Error(error.message)
  if (!odev) notFound()

  const teslimler = veri(
    await supabase
      .from('teslimler')
      .select(TESLIM_ALANLARI)
      .eq('odev_id', id)
      .order('teslim_tarihi')
      .overrideTypes<Teslim[], { merge: false }>(),
  )

  return (
    <>
      <header className={`ders-basi ${renk(odev.ders.id)}`}>
        <Link href={`/dersler/${odev.ders.id}`} className="geri"><Simge ad="geri" />{odev.ders.kod} – {odev.ders.ad}</Link>
        <h1>{odev.baslik}</h1>
        <p>Son teslim: <strong>{tarihYaz(odev.son_teslim)}</strong></p>
        <span><KalanSure sonTeslim={odev.son_teslim} /></span>
        {odev.aciklama && <p className="metin">{odev.aciklama}</p>}
      </header>

      {profil.rol === 'ogrenci' ? (
        <OgrenciBolumu teslim={teslimler[0]} odev={odev} ogrenciId={profil.id} />
      ) : (
        <TeslimlerBolumu teslimler={teslimler} odev={odev} puanlayabilir={profil.rol === 'ogretmen'} />
      )}
    </>
  )
}

async function OgrenciBolumu({ teslim, odev, ogrenciId }: { teslim?: Teslim; odev: Odev; ogrenciId: string }) {
  if (!teslim) {
    return (
      <section className="kutu dar">
        <h2>Teslim yap</h2>
        {new Date() > new Date(odev.son_teslim) && (
          <p className="ileti uyari"><Simge ad="uyari" />Son teslim tarihi geçti. Tesliminiz kabul edilir ve geç teslim olarak görünür.</p>
        )}
        <TeslimFormu odevId={odev.id} ogrenciId={ogrenciId} />
      </section>
    )
  }

  let dosyaEksik = false
  if (teslim.dosya_yolu) {
    const supabase = await sunucuSupabase()
    const { data } = await supabase.storage
      .from(DOSYA_BUCKET)
      .list(`${teslim.ogrenci_id}/${teslim.odev_id}`)
    dosyaEksik = data?.length === 0
  }

  return (
    <section className="kutu">
      <h2>Tesliminiz</h2>
      <div className="teslim-ozeti">
        <Puan puan={teslim.puan} boy={96} />
        <p>Teslim tarihi: <TeslimZamani teslim={teslim} sonTeslim={odev.son_teslim} /></p>
      </div>
      <TeslimIcerigi teslim={dosyaEksik ? { ...teslim, dosya_yolu: null } : teslim} />
      {dosyaEksik && teslim.dosya_yolu && <DosyaTamamla yol={teslim.dosya_yolu} />}
      <p className="soluk">Bu ödevi teslim ettiniz. Aynı ödeve ikinci kez teslim yapılamaz.</p>
    </section>
  )
}

async function TeslimlerBolumu({ teslimler, odev, puanlayabilir }: { teslimler: Teslim[]; odev: Odev; puanlayabilir: boolean }) {
  // Adlar, ders kaydı sonradan silinmiş öğrencileri de içeren veritabanı işlevinden alınır.
  const supabase = await sunucuSupabase()
  const sahipler: ({ teslim_id: number } & Kisi)[] = veri(
    await supabase.rpc('teslim_sahipleri', { p_ders_id: odev.ders_id }),
  )
  const adlar = new Map(sahipler.map((s) => [s.teslim_id, `${s.ad} ${s.soyad}`]))

  return (
    <section>
      <h2>Teslimler</h2>
      <Tablo basliklar={['Öğrenci', 'Teslim tarihi', 'İçerik', 'Puan']} bos="Bu ödeve henüz teslim yapılmamış." simge="teslim">
        {teslimler.map((teslim) => (
          <tr key={teslim.id}>
            <td><KisiAdi ad={adlar.get(teslim.id) ?? '—'} /></td>
            <td><TeslimZamani teslim={teslim} sonTeslim={odev.son_teslim} /></td>
            <td><TeslimIcerigi teslim={teslim} /></td>
            <td>
              <div>
                <Puan puan={teslim.puan} />
                {puanlayabilir && (
                  <EylemFormu eylem={puanVer} dugme="Puanla" satirIci>
                    <input type="hidden" name="teslim_id" value={teslim.id} />
                    <input
                      name="puan"
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      required
                      aria-label={`${adlar.get(teslim.id) ?? 'Öğrenci'} için puan (0-100)`}
                      defaultValue={teslim.puan ?? ''}
                    />
                  </EylemFormu>
                )}
              </div>
            </td>
          </tr>
        ))}
      </Tablo>
    </section>
  )
}
