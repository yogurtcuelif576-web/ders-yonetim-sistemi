import type { ReactNode } from 'react'
import { gecMi, tarihYaz } from '@/lib/bicim'
import type { Kullanici, Teslim } from '@/lib/tipler'

export function Tablo({ basliklar, bos, children }: { basliklar: string[]; bos: string; children: ReactNode[] }) {
  if (children.length === 0) return <p className="soluk">{bos}</p>
  return (
    <div className="tablo-kutusu">
      <table>
        <thead>
          <tr>{basliklar.map((b) => <th key={b} scope="col">{b}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function KisiSecimi({ ad, etiket, kisiler, secili }: { ad: string; etiket: string; kisiler: Kullanici[]; secili?: string }) {
  return (
    <label>
      {etiket}
      <select name={ad} required defaultValue={secili ?? ''}>
        <option value="" disabled>Seçin</option>
        {kisiler.map((k) => <option key={k.id} value={k.id}>{k.ad} {k.soyad}</option>)}
      </select>
    </label>
  )
}

export function DersAlanlari({ kod, ad, aciklama }: { kod?: string; ad?: string; aciklama?: string }) {
  return (
    <>
      <label>Ders kodu<input name="kod" required maxLength={20} defaultValue={kod} /></label>
      <label>Ders adı<input name="ad" required maxLength={200} defaultValue={ad} /></label>
      <label>Açıklama<textarea name="aciklama" rows={3} defaultValue={aciklama} /></label>
    </>
  )
}

export function TeslimIcerigi({ teslim }: { teslim: Teslim }) {
  return (
    <div className="icerik">
      {teslim.metin && <p className="metin">{teslim.metin}</p>}
      {teslim.baglanti && (
        <p><a href={teslim.baglanti} target="_blank" rel="noopener noreferrer">{teslim.baglanti}</a></p>
      )}
      {teslim.dosya_yolu && (
        <p><a href={`/dosya/${teslim.id}`} target="_blank" rel="noopener">Dosyayı aç: {teslim.dosya_yolu.split('/').pop()}</a></p>
      )}
    </div>
  )
}

export function TeslimZamani({ teslim, sonTeslim }: { teslim: Teslim; sonTeslim?: string }) {
  return (
    <>
      {tarihYaz(teslim.teslim_tarihi)}{' '}
      {sonTeslim && gecMi(teslim.teslim_tarihi, sonTeslim) && <span className="rozet uyari">Geç teslim</span>}
    </>
  )
}

export const puanYaz = (puan: number | null) => (puan === null ? 'Puanlanmadı' : String(puan).replace('.', ','))
