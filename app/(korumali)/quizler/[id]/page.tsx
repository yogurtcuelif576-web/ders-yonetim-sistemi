import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EylemFormu } from '@/bilesenler/EylemFormu'
import { QuizDurumu } from '@/bilesenler/Haftalar'
import { Bos, KisiAdi, Puan, renk, Tablo } from '@/bilesenler/Parcalar'
import { QuizFormu } from '@/bilesenler/QuizFormu'
import { Simge } from '@/bilesenler/Simge'
import { quizAc, quizKapat, quizPlaniIptal, quizSil, quizYenidenAc, soruEkle, soruSil } from '@/eylemler/haftalar'
import { harfi, quizDurumu, tarihYaz } from '@/lib/bicim'
import { oturumGerekli, veri } from '@/lib/oturum'
import { sunucuSupabase } from '@/lib/supabase/sunucu'
import type { DersOzeti, Katilim, Kisi, Quiz, Soru } from '@/lib/tipler'

export const metadata: Metadata = { title: 'Quiz' }

export default async function QuizSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const profil = await oturumGerekli()
  const { id } = await params
  if (!/^\d{1,15}$/.test(id)) notFound()
  const supabase = await sunucuSupabase()

  const { data: quiz, error } = await supabase
    .from('quizler')
    .select('id, ders_id, hafta, baslik, aciklama, acilis, kapanis, ders:dersler(id, kod, ad)')
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<Quiz & { ders: DersOzeti }, { merge: false }>()
  if (error) throw new Error(error.message)
  if (!quiz) notFound()

  // RLS: sorular öğrenciye yalnızca quiz açıkken, doğru cevaplar yalnızca katıldığı quiz kapanınca döner.
  const [soruSonucu, katilimSonucu] = await Promise.all([
    supabase
      .from('quiz_sorulari')
      .select('id, quiz_id, soru, secenekler, anahtar:quiz_anahtari(dogru)')
      .eq('quiz_id', id)
      .order('id')
      .overrideTypes<(Soru & { anahtar: { dogru: number } | null })[], { merge: false }>(),
    supabase
      .from('quiz_katilimlari')
      .select('id, quiz_id, ogrenci_id, puan, katilim_tarihi, yanitlar:quiz_yanitlari(soru_id, secilen)')
      .eq('quiz_id', id)
      .order('katilim_tarihi')
      .overrideTypes<Katilim[], { merge: false }>(),
  ])
  const sorular = veri(soruSonucu)
  const katilimlar = veri(katilimSonucu)

  return (
    <>
      <header className={`ders-basi ${renk(quiz.ders.id)}`}>
        <Link href={`/dersler/${quiz.ders.id}`} className="geri"><Simge ad="geri" />{quiz.ders.kod} – {quiz.ders.ad}</Link>
        <h1>{quiz.baslik}</h1>
        <p>{quiz.hafta}. hafta quizi</p>
        <span><QuizDurumu quiz={quiz} /></span>
        {quiz.aciklama && <p className="metin">{quiz.aciklama}</p>}
      </header>
      {profil.rol === 'ogrenci' ? (
        <OgrenciBolumu quiz={quiz} sorular={sorular} katilim={katilimlar[0]} />
      ) : (
        <YonetimBolumu quiz={quiz} sorular={sorular} katilimlar={katilimlar} duzenleyebilir={profil.rol === 'ogretmen'} />
      )}
    </>
  )
}

type AnahtarliSoru = Soru & { anahtar: { dogru: number } | null }

function OgrenciBolumu({ quiz, sorular, katilim }: { quiz: Quiz; sorular: AnahtarliSoru[]; katilim?: Katilim }) {
  const durum = quizDurumu(quiz)
  if (katilim) {
    const secilenler = new Map(katilim.yanitlar.map((y) => [y.soru_id, y.secilen]))
    return (
      <>
        <section className="kutu">
          <h2>Sonucunuz</h2>
          <div className="teslim-ozeti">
            <Puan puan={katilim.puan} boy={96} />
            <p>Katılım tarihi: {tarihYaz(katilim.katilim_tarihi)}</p>
          </div>
          <p className="soluk">
            {durum === 'kapali' ? 'Quiz kapandı. Doğru cevaplar aşağıda işaretlidir.' : 'Doğru cevapları quiz kapandığında burada göreceksiniz.'}
          </p>
        </section>
        <section>
          <h2>Yanıtlarınız</h2>
          <Sorular sorular={sorular} secilenler={secilenler} />
        </section>
      </>
    )
  }
  if (durum === 'planli') return <section><Bos simge="saat">Quiz {tarihYaz(quiz.acilis!)} tarihinde açılacak.</Bos></section>
  if (durum === 'kapali') return <section><Bos simge="kilit">Bu quiz kapandı. Quize katılmadınız.</Bos></section>
  return <section><QuizFormu quizId={quiz.id} sorular={sorular.map(({ id, quiz_id, soru, secenekler }) => ({ id, quiz_id, soru, secenekler }))} /></section>
}

// Soruları seçenekleriyle listeler; doğru cevap ve öğrencinin yanıtı varsa işaretler.
function Sorular({ sorular, secilenler, silinebilir }: { sorular: AnahtarliSoru[]; secilenler?: Map<number, number>; silinebilir?: boolean }) {
  return (
    <ol className="sorular">
      {sorular.map((s, i) => (
        <li key={s.id} className="soru">
          <div className="soru-basi">
            <span className="hafta-no">{i + 1}</span>
            <strong className="metin">{s.soru}</strong>
          </div>
          <ul>
            {s.secenekler.map((secenek, j) => {
              const dogru = s.anahtar?.dogru === j + 1
              const secilen = secilenler?.get(s.id) === j + 1
              const durum = dogru ? 'dogru' : secilen && s.anahtar ? 'yanlis' : secilen ? 'secili' : ''
              return (
                <li key={j} className={`secenek ${durum}`}>
                  <span className="secenek-harfi">{harfi(j)}</span>
                  <span className="metin">{secenek}</span>
                  {(dogru || secilen) && (
                    <small>{[secilen && 'Yanıtınız', dogru && 'Doğru cevap'].filter(Boolean).join(' · ')}</small>
                  )}
                </li>
              )
            })}
          </ul>
          {silinebilir && (
            <EylemFormu eylem={soruSil} dugme="Soruyu sil" satirIci tehlikeli onay="Bu soru silinsin mi?">
              <input type="hidden" name="soru_id" value={s.id} />
            </EylemFormu>
          )}
        </li>
      ))}
    </ol>
  )
}

async function YonetimBolumu({ quiz, sorular, katilimlar, duzenleyebilir }: { quiz: Quiz; sorular: AnahtarliSoru[]; katilimlar: Katilim[]; duzenleyebilir: boolean }) {
  const supabase = await sunucuSupabase()
  const katilanlar: ({ katilim_id: number } & Kisi)[] = veri(await supabase.rpc('quiz_katilanlar', { p_quiz_id: quiz.id }))
  const adlar = new Map(katilanlar.map((k) => [k.katilim_id, `${k.ad} ${k.soyad}`]))
  const durum = quizDurumu(quiz)
  const taslak = durum === 'taslak'
  const ortalama = katilimlar.length && Math.round(katilimlar.reduce((t, k) => t + Number(k.puan), 0) / katilimlar.length)

  return (
    <div className="iki-sutun">
      <div>
        {!taslak && (
          <section>
            <h2>Sonuçlar</h2>
            {katilimlar.length > 0 && <p className="soluk">{katilimlar.length} öğrenci katıldı, ortalama {ortalama}.</p>}
            <Tablo basliklar={['Öğrenci', 'Katılım tarihi', 'Puan']} bos="Bu quize henüz katılan olmadı." simge="kisiler">
              {katilimlar.map((k) => (
                <tr key={k.id}>
                  <td><KisiAdi ad={adlar.get(k.id) ?? '—'} /></td>
                  <td>{tarihYaz(k.katilim_tarihi)}</td>
                  <td><span><Puan puan={k.puan} /></span></td>
                </tr>
              ))}
            </Tablo>
          </section>
        )}
        <section>
          <h2>Sorular</h2>
          {sorular.length === 0
            ? <Bos simge="quiz">{duzenleyebilir ? 'Henüz soru yok. İlk soruyu “Soru ekle” bölümünden yazın.' : 'Bu quizde henüz soru yok.'}</Bos>
            : <Sorular sorular={sorular} silinebilir={duzenleyebilir && taslak} />}
        </section>
      </div>

      {duzenleyebilir && (
        <aside>
          <section className="kutu">
            <h2>Quizin durumu</h2>
            {taslak && sorular.length === 0 && <p className="soluk">Quiz taslak hâlinde, öğrenciler göremez. Açmak için önce soru ekleyin.</p>}
            {taslak && sorular.length > 0 && (
              <EylemFormu eylem={quizAc} dugme="Quizi aç">
                <input type="hidden" name="quiz_id" value={quiz.id} />
                <p className="soluk">Quiz taslak hâlinde, öğrenciler göremez. Açtıktan sonra sorular değiştirilemez.</p>
                <label>Açılış (boş bırakırsanız hemen açılır)<input name="acilis" type="datetime-local" /></label>
                <label>Kapanış (boş bırakırsanız siz kapatana kadar açık kalır)<input name="kapanis" type="datetime-local" /></label>
              </EylemFormu>
            )}
            {durum === 'planli' && (
              <EylemFormu eylem={quizPlaniIptal} dugme="Planı iptal et" sade>
                <input type="hidden" name="quiz_id" value={quiz.id} />
                <p>Quiz {tarihYaz(quiz.acilis!)} tarihinde kendiliğinden açılacak. Soruları değiştirmek için planı iptal edin.</p>
              </EylemFormu>
            )}
            {durum === 'acik' && (
              <EylemFormu eylem={quizKapat} dugme="Quizi kapat" tehlikeli onay="Quiz kapatılsın mı? Katılmış öğrenciler doğru cevapları görecek.">
                <input type="hidden" name="quiz_id" value={quiz.id} />
                <p>Quiz açık, derse kayıtlı öğrenciler katılabilir.</p>
              </EylemFormu>
            )}
            {durum === 'kapali' && (
              <EylemFormu eylem={quizYenidenAc} dugme="Yeniden aç" sade>
                <input type="hidden" name="quiz_id" value={quiz.id} />
                <p>Quiz kapandı. Katılmamış öğrenciler için yeniden açabilirsiniz.</p>
              </EylemFormu>
            )}
          </section>

          {taslak && (
            <section className="kutu">
              <h2>Soru ekle</h2>
              <EylemFormu eylem={soruEkle} dugme="Soruyu ekle" temizle>
                <input type="hidden" name="quiz_id" value={quiz.id} />
                <label>Soru<textarea name="soru" rows={3} required maxLength={2000} /></label>
                <fieldset className="secenek-girisi">
                  <legend>Seçenekler (doğru cevabı işaretleyin)</legend>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i}>
                      <input type="radio" name="dogru" value={i} required aria-label={`${harfi(i - 1)} doğru cevap`} />
                      <input name={`secenek${i}`} required={i <= 2} maxLength={500} placeholder={i <= 2 ? harfi(i - 1) : `${harfi(i - 1)} (isteğe bağlı)`} aria-label={`${harfi(i - 1)} seçeneği`} />
                    </div>
                  ))}
                </fieldset>
              </EylemFormu>
            </section>
          )}

          {katilimlar.length === 0 && (
            <EylemFormu eylem={quizSil} dugme="Quizi sil" satirIci tehlikeli onay="Bu quiz ve soruları silinsin mi?">
              <input type="hidden" name="quiz_id" value={quiz.id} />
            </EylemFormu>
          )}
        </aside>
      )}
    </div>
  )
}
