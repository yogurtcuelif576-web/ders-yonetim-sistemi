import Link from 'next/link'

export default function Bulunamadi() {
  return (
    <main className="tek">
      <h1>Sayfa bulunamadı</h1>
      <p>Aradığınız sayfa yok veya bu sayfayı görme yetkiniz bulunmuyor.</p>
      <p><Link href="/panel">Panele dön</Link></p>
    </main>
  )
}
