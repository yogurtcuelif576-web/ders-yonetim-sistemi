import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Yetkiniz yok' }

export default function YetkisizSayfasi() {
  return (
    <>
      <h1>Bu sayfaya erişim yetkiniz yok</h1>
      <p><Link href="/panel">Panele dön</Link></p>
    </>
  )
}
