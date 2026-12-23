import { createBrowserClient } from '@supabase/ssr'
import { supabaseOrtami } from './ortam'

// Tarayıcıda çalışan bileşenler için Supabase istemcisi
export function istemciSupabase() {
  const { url, anahtar } = supabaseOrtami()
  return createBrowserClient(url, anahtar)
}
