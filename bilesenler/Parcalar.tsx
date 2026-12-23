import Link from 'next/link'
import { Children, cloneElement, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { adSoyad, gecMi, kalanSure, tarihYaz } from '@/lib/bicim'
import { ROL_ADI, type Ders, type Kullanici, type Rol, type Teslim } from '@/lib/tipler'
import { Simge, type SimgeAdi } from './Simge'

// Her derse ve kişiye kimliğinden türeyen sabit bir renk verir (globals.css: .r0 - .r5).
export const renk = (kimlik: number | string) =>
  `r${[...String(kimlik)].reduce((toplam, harf) => toplam + harf.charCodeAt(0), 0) % 6}`

const sira = (i: number) => ({ '--i': i }) as CSSProperties

export function Bos({ simge = 'kitap', children }: { simge?: SimgeAdi; children: ReactNode }) {
  return <div className="bos"><Simge ad={simge} />{children}</div>
}

// Başlığına tıklanınca açılan kutu
export function AcilirKutu({ baslik, acik, children }: { baslik: string; acik?: boolean; children: ReactNode }) {
  return (
    <details className="kutu acilir" open={acik}>
      <summary><h2>{baslik}</h2><Simge ad="arti" /></summary>
      {children}
    </details>
  )
}

type Hucreli = { children?: ReactNode; style?: CSSProperties }

// Dar ekranda satırlar karta dönüşür; her hücre, sütun başlığını data-etiket ile taşır.
export function Tablo({ basliklar, bos, simge, children }: { basliklar: string[]; bos: string; simge?: SimgeAdi; children: ReactElement<Hucreli>[] }) {
  if (children.length === 0) return <Bos simge={simge}>{bos}</Bos>
  return (
    <div className="tablo-kutusu">
      <table>
        <thead>
          <tr>{basliklar.map((b) => <th key={b} scope="col">{b}</th>)}</tr>
        </thead>
        <tbody>
          {children.map((satir, i) =>
            cloneElement(
              satir,
              { style: sira(i) },
              Children.toArray(satir.props.children)
                .filter((h) => isValidElement<Record<string, unknown>>(h))
                .map((hucre, j) => cloneElement(hucre, { 'data-etiket': basliklar[j] })),
            ),
          )}
        </tbody>
      </table>
    </div>
  )
}

export function DersKitabi({ ders, sira: i, children }: { ders: Ders; sira: number; children?: ReactNode }) {
  return (
    <article className={`kitap ${renk(ders.id)}`} style={sira(i)}>
      <Link href={`/dersler/${ders.id}`}>
        <span className="kapak">
          <span className="kod">{ders.kod} </span>
          <span className="ad">{ders.ad} </span>
          <span className="yazar">{adSoyad(ders.ogretmen)} </span>
        </span>
      </Link>
      {children && <div className="kitap-alt">{children}</div>}
    </article>
  )
}

export function KisiAdi({ ad, alt }: { ad: string; alt?: string }) {
  const harfler = ad.split(' ').filter(Boolean)
  const kisaltma = [harfler[0], harfler.length > 1 ? harfler[harfler.length - 1] : ''].map((h) => h?.[0] ?? '').join('')
  return (
    <span className="kisi">
      <span className={`harf ${renk(ad)}`} aria-hidden="true">{kisaltma.toLocaleUpperCase('tr')}</span>
      <span>{ad}{alt && <small>{alt}</small>}</span>
    </span>
  )
}

export const RolRozeti = ({ rol }: { rol: Rol }) => <span className={`rozet ${rol}`}>{ROL_ADI[rol]}</span>

export function KalanSure({ sonTeslim }: { sonTeslim: string }) {
  const { metin, gecti, yakin } = kalanSure(sonTeslim)
  return <span className={`rozet ${gecti ? 'gecti' : yakin ? 'uyari' : 'olumlu'}`}><Simge ad="saat" />{metin}</span>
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
        <p>
          <a className="dosya" href={`/dosya/${teslim.id}`} target="_blank" rel="noopener">
            <Simge ad="dosya" />Dosyayı aç: {teslim.dosya_yolu.split('/').pop()}
          </a>
        </p>
      )}
    </div>
  )
}

export function TeslimZamani({ teslim, sonTeslim }: { teslim: Teslim; sonTeslim?: string }) {
  return (
    <span>
      {tarihYaz(teslim.teslim_tarihi)}{' '}
      {sonTeslim && gecMi(teslim.teslim_tarihi, sonTeslim) && <span className="rozet uyari">Geç teslim</span>}
    </span>
  )
}

// Puanı dolan bir halka içinde gösterir (çevre: 2π × 42 ≈ 264).
export function Puan({ puan, boy }: { puan: number | null; boy?: number }) {
  if (puan === null) return <span className="rozet">Puanlanmadı</span>
  const stil = {
    ...(boy && { '--boy': `${boy}px` }),
    '--puan-rengi': puan >= 70 ? '#0b7d86' : puan >= 50 ? '#e09a12' : '#c93a22',
  } as CSSProperties
  return (
    <span className="halka" style={stil}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" />
        {puan > 0 && <circle cx="50" cy="50" r="42" strokeDasharray="264" strokeDashoffset={264 - (264 * puan) / 100} />}
      </svg>
      <strong>{String(puan).replace('.', ',')}</strong>
    </span>
  )
}
