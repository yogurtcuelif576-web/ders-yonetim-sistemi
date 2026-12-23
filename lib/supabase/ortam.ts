// Supabase proje adresi ve yayımlanabilir anahtar yalnızca ortam değişkenlerinden okunur.
export function supabaseOrtami() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anahtar = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !anahtar) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ortam değişkenleri tanımlanmalıdır.',
    )
  }
  return { url, anahtar }
}
