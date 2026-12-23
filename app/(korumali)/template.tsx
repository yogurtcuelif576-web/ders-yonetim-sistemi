import type { ReactNode } from 'react'

// Şablon her sayfa geçişinde yeniden kurulur; böylece açılış hareketi her sayfada oynar.
export default function SayfaGecisi({ children }: { children: ReactNode }) {
  return <div className="sayfa">{children}</div>
}
