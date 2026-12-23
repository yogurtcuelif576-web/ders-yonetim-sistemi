'use client'

import { useState, useTransition, type FormEvent, type ReactNode } from 'react'
import type { EylemSonucu } from '@/lib/tipler'

type Ozellikler = {
  eylem: (form: FormData) => Promise<EylemSonucu>
  dugme: string
  children?: ReactNode
  onay?: string // verilirse gönderilmeden önce sorulur
  temizle?: boolean // başarılı olunca alanları boşaltır
  satirIci?: boolean
  tehlikeli?: boolean
}

// Sunucu eylemini çağırır, sonucunu (başarı ya da ret nedeni) formun altında gösterir.
export function EylemFormu({ eylem, dugme, children, onay, temizle, satirIci, tehlikeli }: Ozellikler) {
  const [sonuc, setSonuc] = useState<EylemSonucu | null>(null)
  const [bekliyor, basla] = useTransition()

  function gonder(olay: FormEvent<HTMLFormElement>) {
    olay.preventDefault()
    if (onay && !window.confirm(onay)) return
    const form = olay.currentTarget
    const veriler = new FormData(form)
    setSonuc(null)
    basla(async () => {
      try {
        const yanit = await eylem(veriler)
        setSonuc(yanit ?? null)
        if (yanit?.basari && temizle) form.reset()
      } catch (hata) {
        // Next.js yönlendirmeleri hata olarak fırlatır; onları çerçeveye bırak.
        if (hata instanceof Error && 'digest' in hata) throw hata
        setSonuc({ hata: 'Sunucuya ulaşılamadı. Lütfen yeniden deneyin.' })
      }
    })
  }

  return (
    <form method="post" onSubmit={gonder} className={satirIci ? 'form satir-ici' : 'form'}>
      {children}
      <button type="submit" disabled={bekliyor} className={tehlikeli ? 'tehlikeli' : undefined}>
        {bekliyor ? 'Bekleyin…' : dugme}
      </button>
      <Sonuc sonuc={sonuc} />
    </form>
  )
}

export function Sonuc({ sonuc }: { sonuc: EylemSonucu | null }) {
  if (sonuc?.hata) return <p role="alert" className="ileti hata">{sonuc.hata}</p>
  if (sonuc?.basari) return <p role="status" className="ileti basari">{sonuc.basari}</p>
  return null
}
