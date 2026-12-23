type VeritabaniHatasi = { code?: string; message: string }

const GENEL: Record<string, string> = {
  '42501': 'Bu işlem için yetkiniz yok.',
  PGRST116: 'Kayıt bulunamadı veya bu işlem için yetkiniz yok.',
  '23502': 'Zorunlu alanlar boş bırakılamaz.',
  '23514': 'Girilen değerler geçerli değil.',
  '22P02': 'Girilen değerler geçerli değil.',
  '22003': 'Girilen değerler geçerli değil.',
  QZ001: 'Quiz şu anda açık değil.',
  QZ002: 'Quizi açmak için en az bir soru ekleyin.',
  QZ003: 'Quiz açıldığı için artık değiştirilemez.',
}

// PostgreSQL hata kodunu kullanıcıya gösterilecek Türkçe iletiye çevirir.
// "ozel", işleme özgü iletileri belirtir (ör. 23505 → "Bu derse zaten kayıtlısınız.").
export function hataMetni(hata: VeritabaniHatasi, ozel: Record<string, string> = {}): string {
  const kod = hata.code ?? ''
  return ozel[kod] ?? GENEL[kod] ?? 'Beklenmeyen bir hata oluştu. Lütfen yeniden deneyin.'
}

const AUTH: Record<string, string> = {
  invalid_credentials: 'E-posta adresi veya şifre hatalı.',
  email_not_confirmed: 'E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzdaki bağlantıya tıklayın.',
  user_already_exists: 'Bu e-posta adresiyle zaten bir hesap var.',
  email_exists: 'Bu e-posta adresiyle zaten bir hesap var.',
  weak_password: 'Şifre yeterince güçlü değil. En az 6 karakterli bir şifre seçin.',
  email_address_invalid: 'E-posta adresi geçerli değil.',
  validation_failed: 'E-posta adresi veya şifre geçerli değil.',
  over_email_send_rate_limit: 'Çok fazla deneme yapıldı. Lütfen bir süre sonra yeniden deneyin.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı. Lütfen bir süre sonra yeniden deneyin.',
  signup_disabled: 'Yeni hesap açma şu anda kapalı.',
}

export const authHataMetni = (hata: { code?: string }) =>
  AUTH[hata.code ?? ''] ?? 'İşlem tamamlanamadı. Lütfen yeniden deneyin.'
