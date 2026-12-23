'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { hataMetni } from '@/lib/hatalar'
import { kutla } from '@/lib/kutla'
import { istemciSupabase } from '@/lib/supabase/istemci'
import { DOSYA_BUCKET, EN_BUYUK_DOSYA, type EylemSonucu } from '@/lib/tipler'
import { Sonuc } from './EylemFormu'

// Dosya adını Supabase Storage'ın kabul ettiği karakterlere indirger.
function guvenliAd(ad: string) {
  const nokta = ad.lastIndexOf('.')
  const govde = nokta > 0 ? ad.slice(0, nokta) : ad
  const uzanti = nokta > 0 ? ad.slice(nokta + 1) : ''
  const sade = (metin: string) =>
    metin
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // aksanlar: ş → s, ö → o
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  const temizUzanti = sade(uzanti).slice(0, 10)
  return (sade(govde).slice(0, 80) || 'dosya') + (temizUzanti ? `.${temizUzanti}` : '')
}

function dosyaHatasi(dosya: File): string | null {
  if (dosya.size === 0) return 'Seçilen dosya boş.'
  if (dosya.size > EN_BUYUK_DOSYA) return 'Dosya en fazla 20 MB olabilir.'
  return null
}

async function dosyaYukle(yol: string, dosya: File) {
  const { error } = await istemciSupabase()
    .storage.from(DOSYA_BUCKET)
    .upload(yol, dosya, { contentType: dosya.type || 'application/octet-stream' })
  return error
}

// Önce teslim satırı eklenir (yetki, kayıt ve tek teslim kuralları burada denetlenir),
// ardından dosya satırda belirtilen yola yüklenir. Dosya, Vercel'in istek boyutu
// sınırına takılmamak için tarayıcıdan doğrudan Supabase Storage'a gider.
export function TeslimFormu({ odevId, ogrenciId }: { odevId: number; ogrenciId: string }) {
  const router = useRouter()
  const [sonuc, setSonuc] = useState<EylemSonucu | null>(null)
  const [bekliyor, setBekliyor] = useState(false)

  async function gonder(olay: FormEvent<HTMLFormElement>) {
    olay.preventDefault()
    const form = new FormData(olay.currentTarget)
    const metin = String(form.get('metin') ?? '').trim()
    const baglanti = String(form.get('baglanti') ?? '').trim()
    const secilen = form.get('dosya')
    const dosya = secilen instanceof File && secilen.name ? secilen : null

    if (!metin && !baglanti) return setSonuc({ hata: 'Teslim metni veya bağlantısı girin.' })
    if (baglanti && !/^https?:\/\/\S+$/i.test(baglanti)) {
      return setSonuc({ hata: 'Bağlantı http:// veya https:// ile başlamalı ve boşluk içermemelidir.' })
    }
    const sorun = dosya && dosyaHatasi(dosya)
    if (sorun) return setSonuc({ hata: sorun })

    setBekliyor(true)
    setSonuc(null)
    try {
      const yol = dosya ? `${ogrenciId}/${odevId}/${guvenliAd(dosya.name)}` : null
      const { error } = await istemciSupabase().from('teslimler').insert({
        odev_id: odevId,
        ogrenci_id: ogrenciId,
        metin: metin || null,
        baglanti: baglanti || null,
        dosya_yolu: yol,
      })
      if (error) {
        return setSonuc({
          hata: hataMetni(error, {
            '23505': 'Teslim yapılmadı: Bu ödevi zaten teslim ettiniz.',
            '42501': 'Teslim yapılmadı: Bu ödevin dersine kayıtlı değilsiniz.',
          }),
        })
      }
      // Yükleme başarısız olursa sayfa, dosyayı yeniden yükleme formunu gösterir.
      const yuklemeHatasi = dosya && yol ? await dosyaYukle(yol, dosya) : null
      if (!yuklemeHatasi) kutla()
      router.refresh()
    } catch {
      setSonuc({ hata: 'Sunucuya ulaşılamadı. Sayfayı yenileyip yeniden deneyin.' })
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <form method="post" onSubmit={gonder} className="form">
      <label>
        Metin
        <textarea name="metin" rows={5} />
      </label>
      <label>
        Bağlantı
        <input name="baglanti" type="text" inputMode="url" placeholder="https://" />
      </label>
      <label>
        Dosya (isteğe bağlı, en fazla 20 MB)
        <input name="dosya" type="file" />
      </label>
      <p className="soluk">Metin veya bağlantıdan en az biri gereklidir. Teslim sonradan değiştirilemez.</p>
      <button type="submit" disabled={bekliyor}>{bekliyor ? <><span className="bekleme" />Gönderiliyor…</> : 'Teslim et'}</button>
      <Sonuc sonuc={sonuc} />
    </form>
  )
}

// Teslim yapılmış fakat dosyanın yüklenmesi yarıda kalmışsa gösterilir.
export function DosyaTamamla({ yol }: { yol: string }) {
  const router = useRouter()
  const [sonuc, setSonuc] = useState<EylemSonucu | null>(null)
  const [bekliyor, setBekliyor] = useState(false)

  async function gonder(olay: FormEvent<HTMLFormElement>) {
    olay.preventDefault()
    const dosya = new FormData(olay.currentTarget).get('dosya')
    if (!(dosya instanceof File) || !dosya.name) return setSonuc({ hata: 'Bir dosya seçin.' })
    const sorun = dosyaHatasi(dosya)
    if (sorun) return setSonuc({ hata: sorun })

    setBekliyor(true)
    try {
      const hata = await dosyaYukle(yol, dosya)
      if (hata) setSonuc({ hata: 'Dosya yüklenemedi. Lütfen yeniden deneyin.' })
      else router.refresh()
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <form method="post" onSubmit={gonder} className="form">
      <p role="alert" className="ileti hata">
        Tesliminiz kaydedildi ancak dosyası yüklenemedi. Aynı dosyayı yeniden seçip yükleyin.
      </p>
      <input name="dosya" type="file" aria-label="Dosya" />
      <button type="submit" disabled={bekliyor}>{bekliyor ? <><span className="bekleme" />Yükleniyor…</> : 'Dosyayı yükle'}</button>
      <Sonuc sonuc={sonuc} />
    </form>
  )
}
