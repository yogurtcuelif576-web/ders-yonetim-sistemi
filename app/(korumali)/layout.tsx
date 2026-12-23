import Link from 'next/link'
import type { ReactNode } from 'react'
import { cikisYap } from '@/eylemler/oturum'
import { oturumGerekli } from '@/lib/oturum'
import { ROL_ADI, type Rol } from '@/lib/tipler'

const MENU: Record<Rol, [string, string][]> = {
  ogrenci: [['/dersler', 'Bütün dersler'], ['/derslerim', 'Kayıtlı derslerim'], ['/teslimlerim', 'Teslimlerim']],
  ogretmen: [['/dersler', 'Bütün dersler'], ['/derslerim', 'Verdiğim dersler']],
  yonetici: [
    ['/yonetim/kullanicilar', 'Kullanıcılar'],
    ['/dersler', 'Dersler'],
    ['/yonetim/kayitlar', 'Ders kayıtları'],
    ['/yonetim/odevler', 'Ödevler'],
    ['/yonetim/teslimler', 'Teslimler'],
  ],
}

export default async function KorumaliDuzen({ children }: { children: ReactNode }) {
  const profil = await oturumGerekli()
  return (
    <>
      <header className="ust">
        <Link href="/panel" className="marka">Ders Yönetim Sistemi</Link>
        <nav aria-label="Ana menü">
          {MENU[profil.rol].map(([adres, ad]) => <Link key={adres} href={adres}>{ad}</Link>)}
        </nav>
        <div className="oturum">
          <span>{profil.ad} {profil.soyad} <span className="rozet">{ROL_ADI[profil.rol]}</span></span>
          <form action={cikisYap}><button type="submit" className="ikincil">Oturumu kapat</button></form>
        </div>
      </header>
      <main>{children}</main>
    </>
  )
}
