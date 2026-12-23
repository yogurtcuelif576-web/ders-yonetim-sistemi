'use client'

import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Simge } from './Simge'

// PDF slaytı sayfa sayfa gösterir: düğmeler, ok tuşları ve tam ekran.
export function SlaytGosterici({ adres, baslik }: { adres: string; baslik: string }) {
  const kutu = useRef<HTMLDivElement>(null)
  const tuval = useRef<HTMLCanvasElement>(null)
  const [belge, setBelge] = useState<PDFDocumentProxy | null>(null)
  const [sayfa, setSayfa] = useState(1)
  const [hata, setHata] = useState(false)
  const [tamEkranVar, setTamEkranVar] = useState(false)
  const toplam = belge?.numPages ?? 0

  const git = useCallback((fark: number) => setSayfa((s) => Math.min(Math.max(s + fark, 1), toplam || 1)), [toplam])

  useEffect(() => {
    setTamEkranVar(document.fullscreenEnabled)
    let birak = () => {}
    let vazgecildi = false
    ;(async () => {
      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString()
        if (vazgecildi) return
        const gorev = pdfjs.getDocument({ url: adres })
        birak = () => void gorev.destroy()
        const acilan = await gorev.promise
        if (!vazgecildi) setBelge(acilan)
      } catch {
        if (!vazgecildi) setHata(true)
      }
    })()
    return () => {
      vazgecildi = true
      birak()
    }
  }, [adres])

  // Sayfayı kutunun genişliğine (tam ekranda ekrana) sığacak biçimde çizer.
  useEffect(() => {
    if (!belge) return
    let cizim: { cancel: () => void } | null = null
    let surum = 0

    async function ciz() {
      const bu = ++surum
      cizim?.cancel()
      try {
        const s = await belge!.getPage(sayfa)
        const [k, t] = [kutu.current, tuval.current]
        if (bu !== surum || !k || !t) return
        const asil = s.getViewport({ scale: 1 })
        const tam = document.fullscreenElement === k
        const olcek = Math.min(
          k.clientWidth / asil.width,
          (tam ? k.clientHeight - 64 : window.innerHeight * 0.78) / asil.height,
        )
        const yogunluk = Math.min(window.devicePixelRatio || 1, 2)
        const gorunum = s.getViewport({ scale: olcek * yogunluk })
        // Önce ayrı tuvale çizilir; böylece sayfa değişirken ekran boş kalmaz.
        const ara = document.createElement('canvas')
        ara.width = Math.floor(gorunum.width)
        ara.height = Math.floor(gorunum.height)
        const gorev = s.render({ canvas: ara, viewport: gorunum })
        cizim = gorev
        await gorev.promise
        if (bu !== surum) return
        t.width = ara.width
        t.height = ara.height
        t.style.width = `${Math.floor(asil.width * olcek)}px`
        t.getContext('2d')?.drawImage(ara, 0, 0)
      } catch (e) {
        if (bu === surum && !(e instanceof Error && e.name === 'RenderingCancelledException')) setHata(true)
      }
    }

    ciz()
    window.addEventListener('resize', ciz)
    document.addEventListener('fullscreenchange', ciz)
    return () => {
      surum++
      cizim?.cancel()
      window.removeEventListener('resize', ciz)
      document.removeEventListener('fullscreenchange', ciz)
    }
  }, [belge, sayfa])

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') git(1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') git(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [git])

  if (hata) {
    return <p role="alert" className="ileti hata"><Simge ad="uyari" />Slayt burada gösterilemedi. Aşağıdaki bağlantıdan dosyayı açabilirsiniz.</p>
  }

  return (
    <div className="gosterici" ref={kutu}>
      <div className="perde">
        {!belge && <p role="status"><span className="bekleme" />Slayt yükleniyor…</p>}
        <canvas ref={tuval} hidden={!belge} role="img" aria-label={`${baslik}, sayfa ${sayfa}`} />
      </div>
      <div className="kumanda">
        <button type="button" onClick={() => git(-1)} disabled={sayfa <= 1} aria-label="Önceki sayfa"><Simge ad="geri" /></button>
        <span aria-live="polite">{toplam ? `${sayfa} / ${toplam}` : '–'}</span>
        <button type="button" onClick={() => git(1)} disabled={sayfa >= toplam} aria-label="Sonraki sayfa"><Simge ad="ileri" /></button>
        {tamEkranVar && (
          <button
            type="button"
            className="tam-ekran"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : kutu.current?.requestFullscreen())}
          >
            <Simge ad="tamEkran" />Tam ekran
          </button>
        )}
      </div>
    </div>
  )
}
