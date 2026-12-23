import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { Sahne } from '@/bilesenler/Sahne'
import { hesapAc } from '@/eylemler/oturum'
import { profilGetir } from '@/lib/oturum'

export const metadata: Metadata = { title: 'Hesap aç' }

export default async function HesapAcSayfasi() {
  if (await profilGetir()) redirect('/panel')
  return (
    <main className="giris">
      <div className="giris-form">
        <h1>Ders Yönetim Sistemi</h1>
        <div className="form">
          <h2>Hesap aç</h2>
          <EylemFormu eylem={hesapAc} dugme="Hesap aç">
            <div className="ad-satiri">
              <label>Ad<input name="ad" required maxLength={100} autoComplete="given-name" /></label>
              <label>Soyad<input name="soyad" required maxLength={100} autoComplete="family-name" /></label>
            </div>
            <label>E-posta<input name="eposta" type="email" required autoComplete="email" /></label>
            <label>Şifre (en az 6 karakter)<input name="sifre" type="password" required minLength={6} autoComplete="new-password" /></label>
          </EylemFormu>
        </div>
        <p>Hesabınız var mı? <Link href="/giris">Oturum açın</Link></p>
      </div>
      <Sahne />
    </main>
  )
}
