import { redirect } from 'next/navigation'
import { profilGetir } from '@/lib/oturum'

export default async function AnaSayfa() {
  redirect((await profilGetir()) ? '/panel' : '/giris')
}
