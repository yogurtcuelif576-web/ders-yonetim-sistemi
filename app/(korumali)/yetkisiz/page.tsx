import type { Metadata } from 'next'
import Link from 'next/link'
import { Bos } from '@/bilesenler/Parcalar'

export const metadata: Metadata = { title: 'Yetkiniz yok' }

export default function YetkisizSayfasi() {
  return (
    <Bos simge="uyari">
      <h1>Bu sayfaya erişim yetkiniz yok</h1>
      <Link href="/panel">Panele dön</Link>
    </Bos>
  )
}
