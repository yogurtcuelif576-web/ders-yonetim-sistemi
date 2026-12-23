// Arayüzde kullanılan çizgi simgeler (24×24)
const CIZIMLER = {
  panel: 'M4 11.500 12 4l8 7.500M6 10v10h4.500v-5.500h3V20H18V10',
  kitap: 'M5 4h4v16H5zM10.500 7h4v13h-4zM16 6.500l3.300-.9 3 14-3.400.8z',
  derslerim: 'M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zm0 0V20',
  teslim: 'M12 15.500V4.500m0 0L7.500 9M12 4.500 16.500 9M4.500 14.500v5h15v-5',
  kisiler: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 2.800-5.500 6.500-5.500s6.500 2 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.800c2.200.7 3.500 2.500 3.500 5.200',
  kayit: 'M7 4.500H5v16h14v-16h-2M8.500 3h7v3.500h-7zM8.500 13.500l2.500 2.500 4.500-5',
  odev: 'M6 3.500h8.500L19 8v12.500H6zM14 3.500V8.500h5M9 12.500h7M9 16h5',
  puan: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.800l-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8z',
  saat: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2',
  geri: 'M19 12H5m0 0 6-6m-6 6 6 6',
  ileri: 'M5 12h14m0 0-6-6m6 6-6 6',
  asagi: 'M6 9.500l6 6 6-6',
  arti: 'M12 5v14M5 12h14',
  slayt: 'M3.500 4.500h17M5 4.500v11h14v-11M12 15.500v2.500m0 0-3.500 3m3.500-3 3.500 3M10.300 7.800v4.400l3.600-2.200z',
  quiz: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.700 9.700a2.400 2.400 0 1 1 3.300 2.200c-.7.300-1 .8-1 1.600m0 2.700v.1',
  kilit: 'M6 10.500h12v9.500H6zM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500',
  tamEkran: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  dosya: 'M19.500 11.500l-7.800 7.800a4.800 4.800 0 0 1-6.800-6.800l8.300-8.300a3.200 3.200 0 0 1 4.500 4.500l-8 8a1.600 1.600 0 0 1-2.300-2.300l7.300-7.300',
  tamam: 'M4.500 12.500l5 5L19.500 7',
  uyari: 'M12 8v5m0 3.200v.1M12 3.500 21.500 20h-19z',
} as const

export type SimgeAdi = keyof typeof CIZIMLER

export function Simge({ ad }: { ad: SimgeAdi }) {
  return (
    <svg className="simge" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={CIZIMLER[ad]} />
    </svg>
  )
}

export function Logo() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#ffc24b" />
      <path d="M9 10h5v20H9z" fill="#0b5c63" />
      <path d="M15.500 13h5v17h-5z" fill="#c93a22" />
      <path d="m22 12.700 4.800-1.500 5.600 17.900-4.800 1.500z" fill="#073d42" />
    </svg>
  )
}
