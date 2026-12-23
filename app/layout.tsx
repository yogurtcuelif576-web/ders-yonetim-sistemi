import type { Metadata, Viewport } from 'next'
import { Figtree, Outfit } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'

// latin-ext: ğ, ş, ı, İ harfleri için
const baslik = Outfit({ subsets: ['latin', 'latin-ext'], variable: '--yazi-baslik' })
const govde = Figtree({ subsets: ['latin', 'latin-ext'], variable: '--yazi-govde' })

export const metadata: Metadata = {
  title: { default: 'Ders Yönetim Sistemi', template: '%s | Ders Yönetim Sistemi' },
  description: 'WEB 203 Veritabanı Yönetim Sistemleri final projesi',
}

export const viewport: Viewport = { themeColor: '#073d42' }

export default function KokDuzen({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={`${baslik.variable} ${govde.variable}`}>
      <body>{children}</body>
    </html>
  )
}
