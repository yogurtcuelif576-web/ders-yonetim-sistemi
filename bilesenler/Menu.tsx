'use client'

import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { Simge, type SimgeAdi } from './Simge'

export type MenuOgesi = { adres: string; ad: string; simge: SimgeAdi }

function Bekleme() {
  const { pending } = useLinkStatus()
  return pending ? <span className="bekleme" role="status" aria-label="Yükleniyor" /> : null
}

export function Menu({ ogeler }: { ogeler: MenuOgesi[] }) {
  const yol = usePathname()
  return (
    <nav aria-label="Ana menü">
      {ogeler.map(({ adres, ad, simge }) => (
        <Link key={adres} href={adres} aria-current={yol === adres || yol.startsWith(`${adres}/`) ? 'page' : undefined}>
          <Simge ad={simge} />
          {ad}
          <Bekleme />
        </Link>
      ))}
    </nav>
  )
}
