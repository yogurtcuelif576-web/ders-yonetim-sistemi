import Link from 'next/link'
import { quizDurumu, tarihYaz } from '@/lib/bicim'
import { uzantisi } from '@/lib/dosya'
import { HAFTA_SAYISI, type Quiz, type Slayt } from '@/lib/tipler'
import { Simge } from './Simge'

export function HaftaSecimi() {
  return (
    <label>
      Hafta
      <select name="hafta" defaultValue="1">
        {Array.from({ length: HAFTA_SAYISI }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}. hafta</option>)}
      </select>
    </label>
  )
}

export function QuizDurumu({ quiz }: { quiz: Quiz }) {
  const durum = quizDurumu(quiz)
  if (durum === 'taslak') return <span className="rozet">Taslak</span>
  if (durum === 'planli') return <span className="rozet uyari"><Simge ad="saat" />Açılış: {tarihYaz(quiz.acilis!)}</span>
  if (durum === 'kapali') return <span className="rozet gecti"><Simge ad="kilit" />Kapandı</span>
  return (
    <span className="rozet olumlu">
      <Simge ad="tamam" />Açık{quiz.kapanis && ` · ${tarihYaz(quiz.kapanis)} kapanır`}
    </span>
  )
}

// Ders içeriği hafta hafta açılıp kapanır. Açık quizi olan haftalar ile son hafta açık gelir.
export function Haftalar({ slaytlar, quizler, puanlar }: { slaytlar: Slayt[]; quizler: Quiz[]; puanlar: Map<number, number> }) {
  const haftalar = [...new Set([...slaytlar, ...quizler].map((x) => x.hafta))].sort((a, b) => a - b)
  return (
    <div className="haftalar">
      {haftalar.map((hafta) => {
        const s = slaytlar.filter((x) => x.hafta === hafta)
        const q = quizler.filter((x) => x.hafta === hafta)
        const ozet = [s.length && `${s.length} slayt`, q.length && `${q.length} quiz`].filter(Boolean).join(', ')
        return (
          <details key={hafta} className="hafta" open={hafta === haftalar.at(-1) || q.some((x) => quizDurumu(x) === 'acik')}>
            <summary>
              <span className="hafta-no">{hafta}</span>
              <h3>{hafta}. hafta</h3>
              <span className="soluk">{ozet}</span>
              <Simge ad="asagi" />
            </summary>
            <ul className="liste">
              {s.map((slayt) => (
                <li key={`s${slayt.id}`}>
                  <Link href={`/slaytlar/${slayt.id}`}>
                    <span className="simgeli"><Simge ad="slayt" /><strong>{slayt.baslik}</strong></span>
                    <span className="rozet ogretmen">{uzantisi(slayt.dosya_yolu) === 'pdf' ? 'PDF slayt' : 'PowerPoint'}</span>
                  </Link>
                </li>
              ))}
              {q.map((quiz) => (
                <li key={`q${quiz.id}`}>
                  <Link href={`/quizler/${quiz.id}`}>
                    <span className="simgeli"><Simge ad="quiz" /><strong>{quiz.baslik}</strong></span>
                    {puanlar.has(quiz.id) && <span className="rozet yonetici">Puanınız: {String(puanlar.get(quiz.id)).replace('.', ',')}</span>}
                    <QuizDurumu quiz={quiz} />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )
      })}
    </div>
  )
}
