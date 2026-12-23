// Dosya adını Supabase Storage'ın kabul ettiği karakterlere indirger.
export function guvenliAd(ad: string) {
  const nokta = ad.lastIndexOf('.')
  const govde = nokta > 0 ? ad.slice(0, nokta) : ad
  const uzanti = nokta > 0 ? ad.slice(nokta + 1) : ''
  const sade = (metin: string) =>
    metin
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // aksanlar: ş → s, ö → o
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  const temizUzanti = sade(uzanti).slice(0, 10)
  return (sade(govde).slice(0, 80) || 'dosya') + (temizUzanti ? `.${temizUzanti}` : '')
}

export const uzantisi = (ad: string) => ad.split('.').pop()?.toLowerCase() ?? ''

// Tarayıcı PowerPoint türünü her zaman bildirmediği için tür uzantıdan belirlenir.
export const SLAYT_TURLERI: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}
