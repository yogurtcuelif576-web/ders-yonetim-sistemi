import type { Metadata } from 'next'
import Link from 'next/link'
import { oturumGerekli } from '@/lib/oturum'
import { ROL_ADI } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Panel' }

export default async function PanelSayfasi() {
  const profil = await oturumGerekli()
  return (
    <>
      <h1>Hoş geldiniz, {profil.ad} {profil.soyad}</h1>
      <p>Rolünüz: <strong>{ROL_ADI[profil.rol]}</strong></p>
      {profil.rol === 'ogrenci' && (
        <ul>
          <li><Link href="/dersler">Bütün dersleri görün ve derse kaydolun</Link></li>
          <li><Link href="/derslerim">Kayıtlı derslerinizi ve ödevlerini görün</Link></li>
          <li><Link href="/teslimlerim">Teslimlerinizi ve puanlarınızı görün</Link></li>
        </ul>
      )}
      {profil.rol === 'ogretmen' && (
        <ul>
          <li><Link href="/derslerim">Ders açın; derslerinizi, öğrencilerinizi ve ödevlerinizi yönetin</Link></li>
          <li><Link href="/dersler">Bütün dersleri görün</Link></li>
        </ul>
      )}
      {profil.rol === 'yonetici' && (
        <ul>
          <li><Link href="/yonetim/kullanicilar">Kullanıcıları ve rollerini yönetin</Link></li>
          <li><Link href="/dersler">Ders açın ve öğretmen atayın</Link></li>
          <li><Link href="/yonetim/kayitlar">Ders kayıtlarını yönetin</Link></li>
          <li><Link href="/yonetim/odevler">Bütün ödevleri görün</Link></li>
          <li><Link href="/yonetim/teslimler">Bütün teslimleri görün</Link></li>
        </ul>
      )}
    </>
  )
}
