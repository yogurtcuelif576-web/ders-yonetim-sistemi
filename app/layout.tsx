import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Ders Yönetim Sistemi', template: '%s | Ders Yönetim Sistemi' },
  description: 'WEB 203 Veritabanı Yönetim Sistemleri final projesi',
}

export default function KokDuzen({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  )
}
