'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { quizGonder } from '@/eylemler/haftalar'
import { harfi } from '@/lib/bicim'
import { kutla } from '@/lib/kutla'
import type { EylemSonucu, Soru } from '@/lib/tipler'
import { Sonuc } from './EylemFormu'

export function QuizFormu({ quizId, sorular }: { quizId: number; sorular: Soru[] }) {
  const [yanitlar, setYanitlar] = useState<Record<string, number>>({})
  const [sonuc, setSonuc] = useState<EylemSonucu | null>(null)
  const [bekliyor, basla] = useTransition()
  const cevaplanan = Object.keys(yanitlar).length

  function gonder(olay: FormEvent) {
    olay.preventDefault()
    if (cevaplanan < sorular.length) return setSonuc({ hata: 'Bütün soruları cevaplayın.' })
    if (!window.confirm('Yanıtlarınız gönderilsin mi? Quize yalnızca bir kez katılabilirsiniz.')) return
    setSonuc(null)
    basla(async () => {
      try {
        const yanit = await quizGonder(quizId, yanitlar)
        setSonuc(yanit)
        if (yanit.basari) kutla()
      } catch {
        setSonuc({ hata: 'Sunucuya ulaşılamadı. Lütfen yeniden deneyin.' })
      }
    })
  }

  return (
    <form method="post" onSubmit={gonder} className="quiz-formu">
      <div className="ilerleme">
        <span>{cevaplanan} / {sorular.length} soru cevaplandı</span>
        <progress max={sorular.length} value={cevaplanan} aria-label="Cevaplanan soru" />
      </div>
      {sorular.map((s, i) => (
        <fieldset key={s.id} className="soru">
          <legend><span className="hafta-no">{i + 1}</span><span className="metin">{s.soru}</span></legend>
          {s.secenekler.map((secenek, j) => (
            <label key={j} className="secenek">
              <input
                type="radio"
                name={`soru_${s.id}`}
                value={j + 1}
                required
                checked={yanitlar[s.id] === j + 1}
                onChange={() => setYanitlar((y) => ({ ...y, [s.id]: j + 1 }))}
              />
              <span className="secenek-harfi">{harfi(j)}</span>
              <span className="metin">{secenek}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <button type="submit" disabled={bekliyor}>{bekliyor ? <><span className="bekleme" />Gönderiliyor…</> : 'Quizi bitir'}</button>
      <Sonuc sonuc={sonuc} />
    </form>
  )
}
