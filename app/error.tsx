'use client'

export default function HataSayfasi({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="dar">
      <h1>Bir sorun oluştu</h1>
      <p>Sayfa yüklenemedi. Lütfen yeniden deneyin.</p>
      <button type="button" onClick={reset}>Yeniden dene</button>
    </main>
  )
}
