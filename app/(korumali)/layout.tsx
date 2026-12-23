import Link from 'next/link'
import type { ReactNode } from 'react'
import { Menu, type MenuOgesi } from '@/bilesenler/Menu'
import { KisiAdi } from '@/bilesenler/Parcalar'
import { Logo } from '@/bilesenler/Simge'
import { cikisYap } from '@/eylemler/oturum'
import { oturumGerekli } from '@/lib/oturum'
import { ROL_ADI, type Rol } from '@/lib/tipler'

const PANEL: MenuOgesi = { adres: '/panel', ad: 'Panel', simge: 'panel' }

const MENU: Record<Rol, MenuOgesi[]> = {
  ogrenci: [
    PANEL,
    { adres: '/dersler', ad: 'Bütün dersler', simge: 'kitap' },
    { adres: '/derslerim', ad: 'Kayıtlı derslerim', simge: 'derslerim' },
    { adres: '/teslimlerim', ad: 'Teslimlerim', simge: 'teslim' },
  ],
  ogretmen: [
    PANEL,
    { adres: '/dersler', ad: 'Bütün dersler', simge: 'kitap' },
    { adres: '/derslerim', ad: 'Verdiğim dersler', simge: 'derslerim' },
  ],
  yonetici: [
    PANEL,
    { adres: '/yonetim/kullanicilar', ad: 'Kullanıcılar', simge: 'kisiler' },
    { adres: '/dersler', ad: 'Dersler', simge: 'kitap' },
    { adres: '/yonetim/kayitlar', ad: 'Ders kayıtları', simge: 'kayit' },
    { adres: '/yonetim/odevler', ad: 'Ödevler', simge: 'odev' },
    { adres: '/yonetim/teslimler', ad: 'Teslimler', simge: 'teslim' },
  ],
}

export default async function KorumaliDuzen({ children }: { children: ReactNode }) {
  const profil = await oturumGerekli()
  return (
    <div className="kabuk">
      <header className="yan">
        <Link href="/panel" className="marka"><Logo />Ders Yönetim Sistemi</Link>
        <Menu ogeler={MENU[profil.rol]} />
        <div className="oturum">
          <KisiAdi ad={`${profil.ad} ${profil.soyad}`} alt={ROL_ADI[profil.rol]} />
          <form action={cikisYap}><button type="submit">Oturumu kapat</button></form>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}
