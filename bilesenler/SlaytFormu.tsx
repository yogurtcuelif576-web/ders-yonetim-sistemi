'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { guvenliAd, SLAYT_TURLERI, uzantisi } from '@/lib/dosya'
import { hataMetni } from '@/lib/hatalar'
import { istemciSupabase } from '@/lib/supabase/istemci'
import { EN_BUYUK_SLAYT, SLAYT_BUCKET, type EylemSonucu } from '@/lib/tipler'
import { Sonuc } from './EylemFormu'
import { HaftaSecimi } from './Haftalar'

// Dosya önce tarayıcıdan doğrudan Supabase Storage'a yüklenir (Vercel'in istek boyutu
// sınırına takılmaz), ardından slayt satırı eklenir. İkisi de RLS'ye tabidir.
export function SlaytFormu({ dersId }: { dersId: number }) {
  const router = useRouter()
  const [sonuc, setSonuc] = useState<EylemSonucu | null>(null)
  const [bekliyor, setBekliyor] = useState(false)

  async function gonder(olay: FormEvent<HTMLFormElement>) {
    olay.preventDefault()
    const form = olay.currentTarget
    const veriler = new FormData(form)
    const baslik = String(veriler.get('baslik') ?? '').trim()
    const dosya = veriler.get('dosya')

    if (!baslik) return setSonuc({ hata: 'Slayt başlığı boş bırakılamaz.' })
    if (!(dosya instanceof File) || !dosya.name) return setSonuc({ hata: 'Bir slayt dosyası seçin.' })
    const tur = SLAYT_TURLERI[uzantisi(dosya.name)]
    if (!tur) return setSonuc({ hata: 'Slayt PDF veya PowerPoint (ppt, pptx) dosyası olmalıdır.' })
    if (dosya.size === 0) return setSonuc({ hata: 'Seçilen dosya boş.' })
    if (dosya.size > EN_BUYUK_SLAYT) return setSonuc({ hata: 'Slayt en fazla 50 MB olabilir.' })

    setBekliyor(true)
    setSonuc(null)
    try {
      const supabase = istemciSupabase()
      const depo = supabase.storage.from(SLAYT_BUCKET)
      const yol = `${dersId}/${crypto.randomUUID()}/${guvenliAd(dosya.name)}`
      const { error: yuklemeHatasi } = await depo.upload(yol, dosya, { contentType: tur })
      if (yuklemeHatasi) return setSonuc({ hata: 'Slayt yüklenemedi. Lütfen yeniden deneyin.' })

      const { error } = await supabase
        .from('slaytlar')
        .insert({ ders_id: dersId, hafta: Number(veriler.get('hafta')), baslik, dosya_yolu: yol })
      if (error) {
        await depo.remove([yol])
        return setSonuc({ hata: hataMetni(error) })
      }
      form.reset()
      setSonuc({ basari: 'Slayt eklendi.' })
      router.refresh()
    } catch {
      setSonuc({ hata: 'Sunucuya ulaşılamadı. Lütfen yeniden deneyin.' })
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <form method="post" onSubmit={gonder} className="form">
      <HaftaSecimi />
      <label>Başlık<input name="baslik" required maxLength={200} /></label>
      <label>
        Dosya (PDF veya PowerPoint, en fazla 50 MB)
        <input name="dosya" type="file" required accept=".pdf,.ppt,.pptx" />
      </label>
      <p className="soluk">PDF slaytlar site içinde sayfa sayfa açılır. PowerPoint dosyaları indirilir.</p>
      <button type="submit" disabled={bekliyor}>{bekliyor ? <><span className="bekleme" />Yükleniyor…</> : 'Slaytı ekle'}</button>
      <Sonuc sonuc={sonuc} />
    </form>
  )
}
