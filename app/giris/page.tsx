import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { Sahne } from '@/bilesenler/Sahne'
import { girisYap } from '@/eylemler/oturum'
import { profilGetir } from '@/lib/oturum'

export const metadata: Metadata = { title: 'Oturum aç' }

export default async function GirisSayfasi() {
  if (await profilGetir()) redirect('/panel')
  return (
    <main className="giris">
      <div className="giris-form">
        <h1>Ders Yönetim Sistemi</h1>
        <div className="form">
          <h2>Oturum aç</h2>
          <EylemFormu eylem={girisYap} dugme="Oturum aç">
            <label>E-posta<input name="eposta" type="email" required autoComplete="email" /></label>
            <label>Şifre<input name="sifre" type="password" required autoComplete="current-password" /></label>
          </EylemFormu>
        </div>
        <p>Hesabınız yok mu? <Link href="/hesap-ac">Hesap açın</Link></p>
      </div>
      <Sahne />
    </main>
  )
}
