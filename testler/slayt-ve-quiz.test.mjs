// Haftalık slaytların ve quizlerin kısıt ve erişim kurallarını doğrudan veritabanında sınar.
import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { KIMLIK as K, senaryo, veritabaniKur } from './veritabani.mjs'

const YETKI_YOK = '42501'
const TEKRAR = '23505'
const KISIT = '23514'
const BAGLI = ['23001', '23503']
const ACIK_DEGIL = 'QZ001'
const SORUSUZ = 'QZ002'
const ACILMIS = 'QZ003'

let db
before(async () => { db = await veritabaniKur() })
after(async () => { await db.close() })
const dene = (ad, islev) => test(ad, () => senaryo(db, islev))

// ders 1'de (öğretmen1) iki sorulu taslak bir quiz hazırlar.
async function quizHazirla({ sorgu, ol }) {
  await ol('ogretmen1')
  const [{ id }] = await sorgu(`insert into public.quizler (ders_id, hafta, baslik) values (1, 3, 'Quiz') returning id`)
  const sorular = []
  for (const dogru of [2, 1]) {
    const [s] = await sorgu(`select public.soru_ekle($1, 'Soru?', array['A', 'B', 'C'], $2) as id`, [id, dogru])
    sorular.push(s.id)
  }
  return { id, sorular }
}
const ac = (sorgu, id, acilis = `now() - interval '1 hour'`, kapanis = 'null') =>
  sorgu(`update public.quizler set acilis = ${acilis}, kapanis = ${kapanis} where id = $1 returning id`, [id])
const kapat = (sorgu, id) => sorgu(`update public.quizler set kapanis = now() where id = $1 returning id`, [id])

// -------------------------------- Slaytlar --------------------------------

dene('Slayt: öğretmen kendi dersine ekler; kayıtlı öğrenci ve yönetici görür, diğerleri görmez', async ({ sorgu, ol }) => {
  await ol('ogretmen1')
  await sorgu(`insert into storage.objects (bucket_id, name) values ('ders-slaytlari', '1/x/a.pdf')`)
  await sorgu(`insert into public.slaytlar (ders_id, hafta, baslik, dosya_yolu) values (1, 1, 'Giriş', '1/x/a.pdf')`)
  for (const [kim, sayi] of [['ogretmen1', 1], ['ogrenci1', 1], ['yonetici', 1], ['ogrenci2', 0], ['ogrenci3', 0], ['ogretmen2', 0]]) {
    await ol(kim)
    assert.equal((await sorgu(`select * from public.slaytlar`)).length, sayi, kim)
    assert.equal((await sorgu(`select * from storage.objects where bucket_id = 'ders-slaytlari'`)).length, sayi, `${kim} dosya`)
  }
})

dene('Slayt: başkasının dersine eklenemez, silinemez, dosya yüklenemez', async ({ sorgu, ol, hata }) => {
  await ol('ogretmen1')
  await sorgu(`insert into storage.objects (bucket_id, name) values ('ders-slaytlari', '1/x/a.pdf')`)
  await sorgu(`insert into public.slaytlar (ders_id, hafta, baslik, dosya_yolu) values (1, 1, 'Giriş', '1/x/a.pdf')`)
  for (const kim of ['ogretmen2', 'ogrenci1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`insert into public.slaytlar (ders_id, hafta, baslik, dosya_yolu) values (1, 1, 'x', '1/y/b.pdf')`)).code, YETKI_YOK, kim)
    assert.equal((await hata(`insert into storage.objects (bucket_id, name) values ('ders-slaytlari', '1/y/b.pdf')`)).code, YETKI_YOK, kim)
    assert.equal((await hata(`insert into storage.objects (bucket_id, name) values ('ders-slaytlari', 'abc/y/b.pdf')`)).code, YETKI_YOK, kim)
    assert.equal((await hata(`update public.slaytlar set baslik = 'x'`)).code, YETKI_YOK, kim)
    assert.equal((await sorgu(`delete from public.slaytlar returning id`)).length, 0, kim)
    assert.equal((await sorgu(`delete from storage.objects returning id`)).length, 0, kim)
  }
  await ol('ogretmen1')
  assert.equal((await sorgu(`delete from public.slaytlar returning id`)).length, 1)
  assert.equal((await sorgu(`delete from storage.objects where bucket_id = 'ders-slaytlari' returning id`)).length, 1)
})

dene('Slayt: ders el değiştirince yetki yeni öğretmene geçer', async ({ sorgu, ol }) => {
  await ol('ogretmen1')
  await sorgu(`insert into storage.objects (bucket_id, name) values ('ders-slaytlari', '1/x/a.pdf')`)
  await sorgu(`insert into public.slaytlar (ders_id, hafta, baslik, dosya_yolu) values (1, 1, 'Giriş', '1/x/a.pdf')`)
  await ol('yonetici')
  await sorgu(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.ogretmen2])
  for (const [kim, sayi] of [['ogretmen1', 0], ['ogretmen2', 1]]) {
    await ol(kim)
    assert.equal((await sorgu(`select * from public.slaytlar`)).length, sayi, kim)
    assert.equal((await sorgu(`select * from storage.objects where bucket_id = 'ders-slaytlari'`)).length, sayi, kim)
  }
})

dene('Slayt: hafta 1-16, başlık dolu, dosya yolu dersin klasöründe ve PDF/PowerPoint olmalıdır', async ({ sorgu, ol, hata }) => {
  await ol('ogretmen1')
  const ekle = `insert into public.slaytlar (ders_id, hafta, baslik, dosya_yolu) values (1, $1, $2, $3)`
  for (const d of [[0, 'a', '1/x/a.pdf'], [17, 'a', '1/x/a.pdf'], [1, '  ', '1/x/a.pdf'], [1, 'a', '2/x/a.pdf'], [1, 'a', '1/a.pdf'], [1, 'a', '1/x/a.exe'], [1, 'a', '1/x/y/a.pdf']]) {
    assert.equal((await hata(ekle, d)).code, KISIT, d.join())
  }
  await sorgu(ekle, [16, 'a', '1/x/a.PPTX'])
  assert.equal((await hata(ekle, [1, 'b', '1/x/a.PPTX'])).code, TEKRAR)
  await ol('postgres')
  const [b] = await sorgu(`select public from storage.buckets where id = 'ders-slaytlari'`)
  assert.equal(b.public, false)
})

// ---------------------------------- Quiz ----------------------------------

dene('Quiz: yalnızca dersin öğretmeni ekler, açar, soru yazar, siler', async (s) => {
  const { sorgu, ol, hata } = s
  const { id, sorular } = await quizHazirla(s)
  for (const kim of ['ogretmen2', 'ogrenci1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`insert into public.quizler (ders_id, hafta, baslik) values (1, 1, 'x')`)).code, YETKI_YOK, kim)
    assert.equal((await ac(sorgu, id)).length, 0, kim)
    assert.equal((await hata(`select public.soru_ekle($1, 'x', array['A', 'B'], 1)`, [id])).code, YETKI_YOK, kim)
    assert.equal((await sorgu(`delete from public.quiz_sorulari returning id`)).length, 0, kim)
    assert.equal((await sorgu(`delete from public.quizler returning id`)).length, 0, kim)
  }
  await ol('ogretmen1')
  assert.equal((await sorgu(`delete from public.quiz_sorulari where id = $1 returning id`, [sorular[0]])).length, 1)
  assert.equal((await sorgu(`delete from public.quizler returning id`)).length, 1)
})

dene('Quiz: kimse soru, doğru cevap, katılım ve yanıtı işlevler dışında yazamaz', async (s) => {
  const { sorgu, ol, hata } = s
  const { id, sorular } = await quizHazirla(s)
  await ac(sorgu, id)
  await ol('ogrenci1')
  await sorgu(`select public.quiz_gonder($1, '{}')`, [id])
  for (const kim of ['ogretmen1', 'ogrenci1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`insert into public.quiz_sorulari (quiz_id, soru, secenekler) values ($1, 'x', array['A', 'B'])`, [id])).code, YETKI_YOK)
    assert.equal((await hata(`update public.quiz_sorulari set soru = 'x'`)).code, YETKI_YOK)
    assert.equal((await hata(`update public.quiz_anahtari set dogru = 3 where soru_id = $1`, [sorular[0]])).code, YETKI_YOK)
    assert.equal((await hata(`insert into public.quiz_katilimlari (quiz_id, ogrenci_id, puan) values ($1, $2, 100)`, [id, K.ogrenci1])).code, YETKI_YOK)
    assert.equal((await hata(`update public.quiz_katilimlari set puan = 100`)).code, YETKI_YOK)
    assert.equal((await hata(`delete from public.quiz_katilimlari`)).code, YETKI_YOK)
    assert.equal((await hata(`update public.quiz_yanitlari set secilen = 1`)).code, YETKI_YOK)
  }
})

dene('Quiz: öğrenci taslağı görmez, planlananı sorusuz görür, açılınca soruları görür', async (s) => {
  const { sorgu, ol, hata } = s
  const { id } = await quizHazirla(s)
  const gorunen = async (kim) => {
    await ol(kim)
    return [
      (await sorgu(`select * from public.quizler where id = $1`, [id])).length,
      (await sorgu(`select * from public.quiz_sorulari where quiz_id = $1`, [id])).length,
      (await sorgu(`select * from public.quiz_anahtari`)).length,
    ]
  }
  assert.deepEqual(await gorunen('ogrenci1'), [0, 0, 0])
  assert.equal((await hata(`select public.quiz_gonder($1, '{}')`, [id])).code, ACIK_DEGIL)

  await ol('ogretmen1')
  await ac(sorgu, id, `now() + interval '1 day'`)
  assert.deepEqual(await gorunen('ogrenci1'), [1, 0, 0])
  assert.equal((await hata(`select public.quiz_gonder($1, '{}')`, [id])).code, ACIK_DEGIL)

  await ol('ogretmen1')
  await ac(sorgu, id)
  assert.deepEqual(await gorunen('ogrenci1'), [1, 2, 0])
  assert.deepEqual(await gorunen('ogretmen1'), [1, 2, 2])
  assert.deepEqual(await gorunen('yonetici'), [1, 2, 2])
  for (const kim of ['ogrenci2', 'ogrenci3', 'ogretmen2']) assert.deepEqual(await gorunen(kim), [0, 0, 0], kim)
})

dene('Quiz: puanı veritabanı hesaplar; ikinci katılım reddedilir', async (s) => {
  const { sorgu, ol, hata } = s
  const { id, sorular: [s1, s2] } = await quizHazirla(s)
  await ac(sorgu, id)
  await ol('ogrenci1')
  const [k] = await sorgu(`select public.quiz_gonder($1, $2)::float as puan`, [id, { [s1]: 2, [s2]: 3 }])
  assert.equal(k.puan, 50)
  assert.equal((await hata(`select public.quiz_gonder($1, $2)`, [id, { [s1]: 2, [s2]: 1 }])).code, TEKRAR)
  assert.equal((await sorgu(`select * from public.quiz_yanitlari`)).length, 2)
  await ol('ogretmen1')
  const [g] = await sorgu(`select ad, soyad from public.quiz_katilanlar($1)`, [id])
  assert.equal(g.ad, 'Ali')
  assert.equal((await sorgu(`select * from public.quiz_yanitlari`)).length, 2)
  for (const kim of ['ogretmen2', 'ogrenci2', 'ogrenci1']) {
    await ol(kim)
    assert.equal((await sorgu(`select * from public.quiz_katilanlar($1)`, [id])).length, 0, kim)
  }
  await ol('ogrenci2')
  assert.equal((await sorgu(`select * from public.quiz_katilimlari`)).length, 0)
  assert.equal((await sorgu(`select * from public.quiz_yanitlari`)).length, 0)
})

dene('Quiz: tam doğru 100, boş 0 puandır; geçersiz yanıt reddedilir', async (s) => {
  const { sorgu, ol, hata } = s
  const { id, sorular: [s1, s2] } = await quizHazirla(s)
  await ac(sorgu, id)
  await ol('ogrenci1')
  for (const y of [{ [s1]: 4 }, { [s1]: 0 }]) assert.equal((await hata(`select public.quiz_gonder($1, $2)`, [id, y])).code, KISIT)
  assert.equal((await hata(`select public.quiz_gonder($1, $2)`, [id, { [s1]: 'x' }])).code, '22P02')
  assert.equal((await hata(`select public.quiz_gonder($1, null)`, [id])).code, '22P02')
  assert.equal((await sorgu(`select public.quiz_gonder($1, $2)::float as p`, [id, { [s1]: 2, [s2]: 1, 99999: 1 }]))[0].p, 100)
  await ol('yonetici')
  await sorgu(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1)`, [K.ogrenci2])
  await ol('ogrenci2')
  assert.equal((await sorgu(`select public.quiz_gonder($1, '{}')::float as p`, [id]))[0].p, 0)
})

dene('Quiz: kayıtlı olmayan öğrenci, öğretmen, yönetici ve oturumsuz kullanıcı katılamaz', async (s) => {
  const { sorgu, ol, hata } = s
  const { id } = await quizHazirla(s)
  await ac(sorgu, id)
  for (const kim of ['ogrenci2', 'ogrenci3', 'ogretmen1', 'yonetici', null]) {
    await ol(kim)
    assert.equal((await hata(`select public.quiz_gonder($1, '{}')`, [id])).code, YETKI_YOK, String(kim))
  }
  assert.equal((await hata(`select public.soru_ekle($1, 'x', array['A', 'B'], 1)`, [id])).code, YETKI_YOK)
  assert.equal((await hata(`select * from public.quiz_katilanlar($1)`, [id])).code, YETKI_YOK)
})

dene('Quiz: kapanınca katılım reddedilir, katılan öğrenci doğru cevapları görür; yeniden açılabilir', async (s) => {
  const { sorgu, ol, hata } = s
  const { id } = await quizHazirla(s)
  await ac(sorgu, id)
  await ol('ogrenci1')
  await sorgu(`select public.quiz_gonder($1, '{}')`, [id])
  assert.equal((await sorgu(`select * from public.quiz_anahtari`)).length, 0)
  await ol('yonetici')
  await sorgu(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1)`, [K.ogrenci2])
  await ol('ogretmen1')
  assert.equal((await kapat(sorgu, id)).length, 1)

  await ol('ogrenci1')
  assert.equal((await sorgu(`select * from public.quiz_anahtari`)).length, 2)
  await ol('ogrenci2') // katılmadığı kapanmış quizin sorularını ve cevaplarını göremez
  assert.equal((await hata(`select public.quiz_gonder($1, '{}')`, [id])).code, ACIK_DEGIL)
  assert.equal((await sorgu(`select * from public.quiz_sorulari`)).length, 0)
  assert.equal((await sorgu(`select * from public.quiz_anahtari`)).length, 0)

  await ol('ogretmen1')
  await sorgu(`update public.quizler set kapanis = null where id = $1`, [id])
  await ol('ogrenci2')
  await sorgu(`select public.quiz_gonder($1, '{}')`, [id])
})

dene('Quiz: sorusuz quiz açılamaz; açılmış quizin soruları ve açılışı değişmez', async (s) => {
  const { sorgu, ol, hata } = s
  await ol('ogretmen1')
  const [bos] = await sorgu(`insert into public.quizler (ders_id, hafta, baslik) values (1, 1, 'Boş') returning id`)
  assert.equal((await hata(`update public.quizler set acilis = now() where id = $1`, [bos.id])).code, SORUSUZ)
  assert.equal((await hata(`insert into public.quizler (ders_id, hafta, baslik, acilis) values (1, 1, 'x', now())`)).code, YETKI_YOK)

  const { id } = await quizHazirla(s)
  await ac(sorgu, id, `now() + interval '1 day'`)
  await sorgu(`update public.quizler set acilis = null where id = $1`, [id]) // planlanan açılış iptal edilebilir
  await ac(sorgu, id)
  assert.equal((await hata(`update public.quizler set acilis = null where id = $1`, [id])).code, ACILMIS)
  assert.equal((await hata(`select public.soru_ekle($1, 'x', array['A', 'B'], 1)`, [id])).code, ACILMIS)
  assert.equal((await sorgu(`delete from public.quiz_sorulari where quiz_id = $1 returning id`, [id])).length, 0)
  assert.equal((await hata(`update public.quizler set kapanis = acilis where id = $1`, [id])).code, KISIT)
})

dene('Quiz: sorunun 2-5 dolu seçeneği ve bunlardan bir doğru cevabı olmalıdır', async (s) => {
  const { sorgu, hata } = s
  const { id } = await quizHazirla(s)
  const ekle = `select public.soru_ekle($1, $2, $3, $4)`
  for (const [soru, sec, dogru] of [
    ['x', ['A'], 1], ['x', ['1', '2', '3', '4', '5', '6'], 1], ['x', ['A', ''], 1], ['x', ['A', null], 1],
    ['  ', ['A', 'B'], 1], ['x', ['A', 'B'], 3], ['x', ['A', 'B'], 0], ['x', ['A', 'B'], null],
  ]) assert.equal((await hata(ekle, [id, soru, sec, dogru])).code, KISIT, JSON.stringify([soru, sec, dogru]))
  await sorgu(ekle, [id, 'x', ['1', '2', '3', '4', '5'], 5])
})

dene('Quiz: katılım olan quiz silinemez; kaydı silinen öğrenci sonucunu görmeye devam eder', async (s) => {
  const { sorgu, ol, hata } = s
  const { id } = await quizHazirla(s)
  await ac(sorgu, id)
  await ol('ogrenci1')
  await sorgu(`select public.quiz_gonder($1, '{}')`, [id])
  await ol('ogretmen1')
  assert.ok(BAGLI.includes((await hata(`delete from public.quizler where id = $1`, [id])).code))
  await ol('yonetici')
  await sorgu(`delete from public.kayitlar where ogrenci_id = $1`, [K.ogrenci1])
  await ol('ogrenci1')
  assert.equal((await sorgu(`select q.baslik, k.puan from public.quiz_katilimlari k join public.quizler q on q.id = k.quiz_id`)).length, 1)
  await ol('ogretmen1')
  assert.equal((await sorgu(`select * from public.quiz_katilanlar($1)`, [id]))[0].ad, 'Ali')
})
