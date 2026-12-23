// Ödev metnindeki kısıt ve erişim kurallarının, arayüzden bağımsız olarak
// doğrudan veritabanında geçerli olduğunu sınar. Çalıştırma: npm test
import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { KIMLIK as K, senaryo, veritabaniKur } from './veritabani.mjs'

const YETKI_YOK = '42501' // yetki ya da RLS politikası ihlali
const TEKRAR = '23505' // unique / primary key ihlali
const KISIT = '23514' // check ihlali
const BOS = '23502' // not null ihlali
const BAGLI = ['23001', '23503'] // yabancı anahtar ihlali

let db
before(async () => { db = await veritabaniKur() })
after(async () => { await db.close() })

const dene = (ad, islev) => test(ad, () => senaryo(db, islev))
const TABLOLAR = [
  'kullanicilar', 'dersler', 'kayitlar', 'odevler', 'teslimler',
  'slaytlar', 'quizler', 'quiz_sorulari', 'quiz_anahtari', 'quiz_katilimlari', 'quiz_yanitlari',
]
const idler = (satirlar) => satirlar.map((s) => s.id).sort()

// ----------------------------- 2.1 Hesap açma -----------------------------

dene('2.1.2 Hesap açılınca öğrenci rolüyle profil oluşur; istemcinin gönderdiği rol yok sayılır', async ({ sorgu }) => {
  await sorgu(`insert into auth.users (id, raw_user_meta_data)
    values ('00000000-0000-4000-8000-0000000000aa', '{"ad":" Deniz ","soyad":"Yeni","rol":"yonetici"}')`)
  const [p] = await sorgu(`select ad, soyad, rol from public.kullanicilar where id = '00000000-0000-4000-8000-0000000000aa'`)
  assert.deepEqual(p, { ad: 'Deniz', soyad: 'Yeni', rol: 'ogrenci' })
})

dene('2.1.2 Supabase panelinden adsız açılan hesap da profil alır', async ({ sorgu }) => {
  await sorgu(`insert into auth.users (id) values ('00000000-0000-4000-8000-0000000000ab')`)
  const [p] = await sorgu(`select rol from public.kullanicilar where id = '00000000-0000-4000-8000-0000000000ab'`)
  assert.equal(p.rol, 'ogrenci')
})

// ----------------------------- 3 Veri modeli ------------------------------

dene('3 Bütün uygulama tablolarında RLS etkindir', async ({ sorgu }) => {
  const s = await sorgu(`select relname, relrowsecurity from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'`)
  assert.deepEqual(s.map((x) => x.relname).sort(), [...TABLOLAR].sort())
  assert.ok(s.every((x) => x.relrowsecurity))
})

dene('3.1 Her dersin öğretmen rolünde bir öğretmeni olmalıdır', async ({ sorgu, hata }) => {
  assert.equal((await hata(`insert into public.dersler (kod, ad) values ('X', 'X')`)).code, BOS)
  assert.ok(BAGLI.includes((await hata(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1)`, [K.ogrenci1])).code))
  assert.ok(BAGLI.includes((await hata(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.yonetici])).code))
  // Dersi olan öğretmenin rolü düşürülemez, hesabı silinemez
  assert.ok(BAGLI.includes((await hata(`update public.kullanicilar set rol = 'ogrenci' where id = $1`, [K.ogretmen1])).code))
  assert.ok(BAGLI.includes((await hata(`delete from auth.users where id = $1`, [K.ogretmen1])).code))
  // Dersi devredilince rolü değişebilir
  await sorgu(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.ogretmen2])
  await sorgu(`update public.kullanicilar set rol = 'ogrenci' where id = $1`, [K.ogretmen1])
})

dene('3.2 Bir öğrencinin aynı ders için en fazla bir kaydı olur', async ({ hata }) => {
  assert.equal((await hata(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1)`, [K.ogrenci1])).code, TEKRAR)
})

dene('3.3 Ödev bir derse ait olmalı; başlık ve son teslim boş bırakılamaz', async ({ hata }) => {
  assert.equal((await hata(`insert into public.odevler (baslik, son_teslim) values ('a', now())`)).code, BOS)
  assert.ok(BAGLI.includes((await hata(`insert into public.odevler (ders_id, baslik, son_teslim) values (999, 'a', now())`)).code))
  assert.equal((await hata(`insert into public.odevler (ders_id, son_teslim) values (1, now())`)).code, BOS)
  assert.equal((await hata(`insert into public.odevler (ders_id, baslik, son_teslim) values (1, '   ', now())`)).code, KISIT)
  assert.equal((await hata(`insert into public.odevler (ders_id, baslik) values (1, 'a')`)).code, BOS)
})

dene('3.4 Bir öğrencinin aynı ödev için en fazla bir teslimi olur', async ({ hata }) => {
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin) values (1, $1, 'x')`, [K.ogrenci1])).code, TEKRAR)
})

dene('3.5 Teslim puansız oluşur; puan 0-100 (dâhil) olmalıdır', async ({ sorgu, hata }) => {
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin, puan) values (2, $1, 'x', 50)`, [K.ogrenci1])).code, KISIT)
  for (const puan of ['-1', '101', '100.01', '-0.01', 'NaN']) {
    assert.equal((await hata(`update public.teslimler set puan = $1 where id = 1`, [puan])).code, KISIT, puan)
  }
  for (const puan of ['0', '100', '87.5']) await sorgu(`update public.teslimler set puan = $1 where id = 1`, [puan])
})

dene('3 Dosyalar private bucket’ta tutulur', async ({ sorgu }) => {
  const [b] = await sorgu(`select public from storage.buckets where id = 'teslim-dosyalari'`)
  assert.equal(b.public, false)
})

// ------------------------ 4 Oturum açmamış kullanıcı ----------------------

dene('4 Oturum açmamış kullanıcı hiçbir tabloya ve dosyaya erişemez', async ({ sorgu, ol, hata }) => {
  await ol(null)
  for (const t of TABLOLAR) {
    assert.equal((await hata(`select * from public.${t}`)).code, YETKI_YOK, t)
    assert.equal((await hata(`delete from public.${t}`)).code, YETKI_YOK, t)
  }
  assert.equal((await hata(`select * from public.teslim_sahipleri(1)`)).code, YETKI_YOK)
  assert.equal((await sorgu(`select * from storage.objects`)).length, 0)
  assert.equal((await hata(`insert into storage.objects (bucket_id, name) values ('teslim-dosyalari', 'x')`)).code, YETKI_YOK)
})

// ---------------------------- 4 kullanicilar ------------------------------

dene('4 kullanicilar: öğrenci kendisini ve öğretmenleri görür', async ({ sorgu, ol }) => {
  await ol('ogrenci1')
  assert.deepEqual(idler(await sorgu(`select id from public.kullanicilar`)), [K.ogretmen1, K.ogretmen2, K.ogrenci1])
})

dene('4 kullanicilar: öğretmen kendisini, öğretmenleri ve kayıtlı öğrencilerini görür', async ({ sorgu, ol }) => {
  await ol('ogretmen1')
  assert.deepEqual(idler(await sorgu(`select id from public.kullanicilar`)), [K.ogretmen1, K.ogretmen2, K.ogrenci1])
  await ol('ogretmen2')
  assert.deepEqual(idler(await sorgu(`select id from public.kullanicilar`)), [K.ogretmen1, K.ogretmen2])
})

dene('4 kullanicilar: yönetici herkesi görür ve rol değiştirir', async ({ sorgu, ol }) => {
  await ol('yonetici')
  assert.equal((await sorgu(`select id from public.kullanicilar`)).length, 6)
  const s = await sorgu(`update public.kullanicilar set rol = 'ogretmen' where id = $1 returning rol`, [K.ogrenci2])
  assert.equal(s[0].rol, 'ogretmen')
})

dene('2.2.1 Yönetici, derse kayıtlı ve teslimi olan öğrencinin de rolünü değiştirir', async ({ sorgu, ol }) => {
  for (const rol of ['ogretmen', 'yonetici', 'ogrenci']) {
    await ol('yonetici')
    const s = await sorgu(`update public.kullanicilar set rol = $2 where id = $1 returning rol`, [K.ogrenci1, rol])
    assert.equal(s[0].rol, rol)
  }
  await ol('ogrenci1') // yeniden öğrenci olunca kaydı ve teslimi yerindedir
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 1)
  assert.equal((await sorgu(`select * from public.teslimler`)).length, 1)
})

dene('4 kullanicilar: öğrenci ve öğretmen kendi rolünü değiştiremez', async ({ sorgu, ol }) => {
  for (const kim of ['ogrenci1', 'ogretmen1']) {
    await ol(kim)
    const s = await sorgu(`update public.kullanicilar set rol = 'yonetici' where id = $1 returning id`, [K[kim]])
    assert.equal(s.length, 0)
  }
  await ol('postgres')
  const s = await sorgu(`select id from public.kullanicilar where rol = 'yonetici'`)
  assert.deepEqual(idler(s), [K.yonetici])
})

dene('4 kullanicilar: kimse API üzerinden profil ekleyemez, silemez, ad değiştiremez', async ({ ol, hata }) => {
  for (const kim of ['ogrenci1', 'ogretmen1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`insert into public.kullanicilar (id, ad, soyad, rol) values (gen_random_uuid(), 'a', 'b', 'yonetici')`)).code, YETKI_YOK)
    assert.equal((await hata(`delete from public.kullanicilar`)).code, YETKI_YOK)
    assert.equal((await hata(`update public.kullanicilar set ad = 'x'`)).code, YETKI_YOK)
  }
})

// ------------------------------- 4 dersler --------------------------------

dene('4 dersler: oturum açan herkes bütün dersleri öğretmen adıyla görür', async ({ sorgu, ol }) => {
  for (const kim of ['ogrenci2', 'ogretmen1', 'yonetici']) {
    await ol(kim)
    const s = await sorgu(`select d.id, k.ad from public.dersler d join public.kullanicilar k on k.id = d.ogretmen_id order by d.id`)
    assert.deepEqual(s.map((x) => x.ad), ['Orhan', 'Oya'], kim)
  }
})

dene('4 dersler: öğrenci ders açamaz ve güncelleyemez', async ({ sorgu, ol, hata }) => {
  await ol('ogrenci1')
  assert.equal((await hata(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1)`, [K.ogretmen1])).code, YETKI_YOK)
  assert.equal((await hata(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1)`, [K.ogrenci1])).code, YETKI_YOK)
  assert.equal((await sorgu(`update public.dersler set ad = 'X' returning id`)).length, 0)
})

dene('4 dersler: öğretmen yalnızca kendi adına ders açar, yalnızca kendi dersini günceller', async ({ sorgu, ol, hata }) => {
  await ol('ogretmen1')
  await sorgu(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1) returning id`, [K.ogretmen1])
  assert.equal((await hata(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1)`, [K.ogretmen2])).code, YETKI_YOK)
  assert.equal((await sorgu(`update public.dersler set ad = 'Yeni ad' where id = 1 returning id`)).length, 1)
  assert.equal((await sorgu(`update public.dersler set ad = 'Yeni ad' where id = 2 returning id`)).length, 0)
})

dene('4 dersler: öğretmen dersin öğretmenini değiştiremez', async ({ sorgu, ol, hata }) => {
  await ol('ogretmen1')
  assert.equal((await hata(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.ogretmen2])).code, YETKI_YOK)
  assert.equal((await sorgu(`update public.dersler set ogretmen_id = $1 where id = 2 returning id`, [K.ogretmen1])).length, 0)
})

dene('4 dersler: yönetici ders açar, yalnızca öğretmen rolündekini atar, ders bilgisini değiştiremez', async ({ sorgu, ol, hata }) => {
  await ol('yonetici')
  await sorgu(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1) returning id`, [K.ogretmen2])
  await sorgu(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.ogretmen2])
  assert.ok(BAGLI.includes((await hata(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.ogrenci1])).code))
  assert.ok(BAGLI.includes((await hata(`insert into public.dersler (kod, ad, ogretmen_id) values ('X', 'X', $1)`, [K.yonetici])).code))
  assert.equal((await hata(`update public.dersler set ad = 'X' where id = 1`)).code, YETKI_YOK)
})

dene('4 dersler: hiç kimse API üzerinden ders silemez', async ({ ol, hata }) => {
  for (const kim of ['ogrenci1', 'ogretmen1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`delete from public.dersler`)).code, YETKI_YOK)
  }
})

dene('2.3.3 Öğretmen yetkileri o anda atanmış öğretmene aittir', async ({ sorgu, ol, hata }) => {
  await sorgu(`insert into storage.objects (bucket_id, name) values ('teslim-dosyalari', $1)`, [`${K.ogrenci1}/1/ali.pdf`])
  await ol('yonetici')
  await sorgu(`update public.dersler set ogretmen_id = $1 where id = 1`, [K.ogretmen2])

  await ol('ogretmen1') // eski öğretmen bütün yetkilerini yitirir
  assert.equal((await sorgu(`update public.dersler set ad = 'X' where id = 1 returning id`)).length, 0)
  for (const t of ['kayitlar', 'odevler', 'teslimler']) assert.equal((await sorgu(`select * from public.${t}`)).length, 0, t)
  assert.equal((await sorgu(`select * from storage.objects`)).length, 0)
  assert.equal((await sorgu(`select * from public.teslim_sahipleri(1)`)).length, 0)
  assert.equal((await sorgu(`update public.teslimler set puan = 1 returning id`)).length, 0)
  assert.equal((await hata(`insert into public.odevler (ders_id, baslik, son_teslim) values (1, 'a', now())`)).code, YETKI_YOK)

  await ol('ogretmen2') // yeni öğretmen hepsini kazanır
  assert.equal((await sorgu(`select * from public.kayitlar where ders_id = 1`)).length, 1)
  assert.equal((await sorgu(`select * from storage.objects`)).length, 2)
  assert.equal((await sorgu(`update public.teslimler set puan = 1 returning id`)).length, 2)
})

// ------------------------------- 4 kayitlar -------------------------------

dene('4 kayitlar: öğrenci yalnızca kendisini kaydeder ve kendi kayıtlarını görür', async ({ sorgu, ol, hata }) => {
  await ol('ogrenci2')
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 0)
  await sorgu(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1) returning ders_id`, [K.ogrenci2])
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 1)
  assert.equal((await hata(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1)`, [K.ogrenci2])).code, TEKRAR)
  assert.equal((await hata(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 2)`, [K.ogrenci1])).code, YETKI_YOK)
  assert.equal((await sorgu(`delete from public.kayitlar returning ders_id`)).length, 0)
})

dene('4 kayitlar: öğretmen yalnızca kendi derslerinin kayıtlarını görür; ekleyemez, silemez', async ({ sorgu, ol, hata }) => {
  await ol('ogretmen1')
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 1)
  assert.equal((await hata(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1)`, [K.ogrenci2])).code, YETKI_YOK)
  assert.equal((await sorgu(`delete from public.kayitlar returning ders_id`)).length, 0)
  await ol('ogretmen2')
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 0)
})

dene('4 kayitlar: yönetici öğrenciyi kaydeder ve kaydını siler; öğrenci olmayanı kaydedemez', async ({ sorgu, ol, hata }) => {
  await ol('yonetici')
  await sorgu(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 2)`, [K.ogrenci2])
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 2)
  for (const kim of ['ogretmen1', 'yonetici']) {
    assert.equal((await hata(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 2)`, [K[kim]])).code, YETKI_YOK, kim)
  }
  assert.equal((await sorgu(`delete from public.kayitlar where ogrenci_id = $1 returning ders_id`, [K.ogrenci1])).length, 1)
})

dene('2.4.2 Kayıt silinince öğrenci dersin (teslim etmediği) ödevlerine erişemez', async ({ sorgu, ol, hata }) => {
  await ol('ogrenci1')
  assert.equal((await sorgu(`select * from public.odevler`)).length, 2)
  await ol('yonetici')
  await sorgu(`delete from public.kayitlar where ogrenci_id = $1`, [K.ogrenci1])
  await ol('ogrenci1')
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 0)
  assert.deepEqual((await sorgu(`select id from public.odevler`)).map((x) => Number(x.id)), [1]) // yalnızca teslim ettiği
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin) values (2, $1, 'x')`, [K.ogrenci1])).code, YETKI_YOK)
})

// ------------------------------- 4 odevler --------------------------------

dene('4 odevler: kim hangi ödevleri görür', async ({ sorgu, ol }) => {
  const beklenen = { ogrenci1: [1, 2], ogrenci2: [], ogrenci3: [1], ogretmen1: [1, 2], ogretmen2: [3], yonetici: [1, 2, 3] }
  for (const [kim, liste] of Object.entries(beklenen)) {
    await ol(kim)
    assert.deepEqual((await sorgu(`select id from public.odevler order by id`)).map((x) => Number(x.id)), liste, kim)
  }
})

dene('4 odevler: yalnızca dersin öğretmeni ödev ekler; kimse güncelleyemez, silemez', async ({ sorgu, ol, hata }) => {
  const ekle = `insert into public.odevler (ders_id, baslik, aciklama, son_teslim) values ($1, 'Yeni', 'Açıklama', now()) returning id`
  await ol('ogretmen1')
  assert.equal((await sorgu(ekle, [1])).length, 1)
  assert.equal((await hata(ekle, [2])).code, YETKI_YOK)
  for (const kim of ['ogrenci1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(ekle, [1])).code, YETKI_YOK, kim)
  }
  for (const kim of ['ogrenci1', 'ogretmen1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`update public.odevler set baslik = 'X'`)).code, YETKI_YOK)
    assert.equal((await hata(`delete from public.odevler`)).code, YETKI_YOK)
  }
})

// ------------------------------ 4 teslimler -------------------------------

dene('4 teslimler: kim hangi teslimleri görür', async ({ sorgu, ol }) => {
  const beklenen = { ogrenci1: 1, ogrenci2: 0, ogrenci3: 1, ogretmen1: 2, ogretmen2: 0, yonetici: 2 }
  for (const [kim, sayi] of Object.entries(beklenen)) {
    await ol(kim)
    assert.equal((await sorgu(`select * from public.teslimler`)).length, sayi, kim)
  }
})

dene('4 teslimler: öğrenci kayıtlı olduğu derse teslim yapar; geç teslim kabul, ikinci teslim reddedilir', async ({ sorgu, ol, hata }) => {
  await ol('ogrenci1')
  const ekle = `insert into public.teslimler (odev_id, ogrenci_id, metin, baglanti) values ($1, $2, $3, $4) returning puan`
  const [t] = await sorgu(ekle, [2, K.ogrenci1, null, 'https://ornek.com/odev']) // süresi geçmiş ödev
  assert.equal(t.puan, null)
  assert.equal((await hata(ekle, [2, K.ogrenci1, 'tekrar', null])).code, TEKRAR)
  assert.equal((await hata(ekle, [3, K.ogrenci1, 'kayıtsız ders', null])).code, YETKI_YOK)
})

dene('4 teslimler: başkası adına, puanlı, içeriksiz veya sahte tarihli teslim reddedilir', async ({ sorgu, ol, hata }) => {
  await ol('postgres')
  await sorgu(`insert into public.kayitlar (ogrenci_id, ders_id) values ($1, 1)`, [K.ogrenci2])
  await ol('ogrenci1')
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin) values (2, $1, 'x')`, [K.ogrenci2])).code, YETKI_YOK)
  assert.ok([YETKI_YOK, KISIT].includes((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin, puan) values (2, $1, 'x', 100)`, [K.ogrenci1])).code))
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin) values (2, $1, '  ')`, [K.ogrenci1])).code, KISIT)
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, baglanti) values (2, $1, 'javascript:alert(1)')`, [K.ogrenci1])).code, KISIT)
  assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin, teslim_tarihi) values (2, $1, 'x', now() - interval '30 days')`, [K.ogrenci1])).code, YETKI_YOK)
  // puan: null açıkça gönderilirse kabul edilir
  await sorgu(`insert into public.teslimler (odev_id, ogrenci_id, metin, puan) values (2, $1, 'x', null)`, [K.ogrenci1])
})

dene('4 teslimler: öğretmen ve yönetici teslim ekleyemez', async ({ ol, hata }) => {
  for (const kim of ['ogretmen1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin) values (2, $1, 'x')`, [K[kim]])).code, YETKI_YOK)
    assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin) values (2, $1, 'x')`, [K.ogrenci1])).code, YETKI_YOK)
  }
})

dene('4 teslimler: yalnızca dersin öğretmeni puanlar', async ({ sorgu, ol, hata }) => {
  const puanla = `update public.teslimler set puan = 90 where id = 1 returning puan`
  for (const kim of ['ogrenci1', 'ogretmen2', 'yonetici']) {
    await ol(kim)
    assert.equal((await sorgu(puanla)).length, 0, kim)
  }
  await ol('ogretmen1')
  assert.equal(Number((await sorgu(puanla))[0].puan), 90)
  assert.equal((await hata(`update public.teslimler set puan = 101 where id = 1`)).code, KISIT)
  assert.equal((await hata(`update public.teslimler set metin = 'değişti' where id = 1`)).code, YETKI_YOK)
})

dene('4 teslimler: kimse teslim silemez', async ({ ol, hata }) => {
  for (const kim of ['ogrenci1', 'ogretmen1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(`delete from public.teslimler`)).code, YETKI_YOK)
  }
})

dene('2.6.2 Öğrenci, kaydı silindikten sonra da teslimini ve puanını görür', async ({ sorgu, ol }) => {
  await ol('ogrenci3')
  assert.equal((await sorgu(`select * from public.kayitlar`)).length, 0)
  const s = await sorgu(`select t.puan, o.baslik, d.ad from public.teslimler t
    join public.odevler o on o.id = t.odev_id join public.dersler d on d.id = o.ders_id`)
  assert.equal(s.length, 1)
  assert.equal(Number(s[0].puan), 80)
})

dene('2.5.4 Öğretmen, kaydı silinmiş öğrencinin teslimini de öğrenci adıyla görür', async ({ sorgu, ol }) => {
  await ol('ogretmen1')
  assert.deepEqual((await sorgu(`select ad from public.teslim_sahipleri(1) order by ad`)).map((x) => x.ad), ['Ali', 'Cem'])
  assert.equal((await sorgu(`select * from public.kullanicilar where id = $1`, [K.ogrenci3])).length, 0)
  for (const kim of ['ogretmen2', 'ogrenci1']) {
    await ol(kim)
    assert.equal((await sorgu(`select * from public.teslim_sahipleri(1)`)).length, 0, kim)
  }
  await ol('yonetici')
  assert.equal((await sorgu(`select * from public.teslim_sahipleri(1)`)).length, 2)
})

// -------------------------------- 4 Dosyalar ------------------------------

dene('4 Dosyalar: öğrenci yalnızca kendi teslimine dosya yükler', async ({ sorgu, ol, hata }) => {
  const yukle = `insert into storage.objects (bucket_id, name) values ('teslim-dosyalari', $1) returning name`
  const kendi = `${K.ogrenci1}/1/ali.pdf`
  for (const kim of ['ogrenci2', 'ogretmen1', 'yonetici']) {
    await ol(kim)
    assert.equal((await hata(yukle, [kendi])).code, YETKI_YOK, kim)
  }
  await ol('ogrenci1')
  assert.equal((await sorgu(yukle, [kendi])).length, 1)
  assert.equal((await hata(yukle, [`${K.ogrenci1}/1/baska.pdf`])).code, YETKI_YOK)
  assert.equal((await hata(yukle, [`${K.ogrenci3}/1/cem.pdf`])).code, YETKI_YOK)
  assert.equal((await sorgu(`update storage.objects set name = 'x' returning name`)).length, 0)
  assert.equal((await sorgu(`delete from storage.objects returning name`)).length, 0)
})

dene('4 Dosyalar: teslim satırında başka öğrencinin dosya yolu gösterilemez', async ({ ol, hata }) => {
  await ol('ogrenci1')
  for (const yol of [`${K.ogrenci3}/1/cem.pdf`, `${K.ogrenci1}/1/x.pdf`, `${K.ogrenci1}/2/`, `${K.ogrenci1}/2/a/b.pdf`, 'x.pdf', '']) {
    assert.equal((await hata(`insert into public.teslimler (odev_id, ogrenci_id, metin, dosya_yolu) values (2, $1, 'x', $2)`, [K.ogrenci1, yol])).code, KISIT, yol)
  }
})

dene('4 Dosyalar: dosyayı sahibi, dersin öğretmeni ve yönetici görür', async ({ sorgu, ol }) => {
  const beklenen = { ogrenci1: 0, ogrenci2: 0, ogrenci3: 1, ogretmen1: 1, ogretmen2: 0, yonetici: 1 }
  for (const [kim, sayi] of Object.entries(beklenen)) {
    await ol(kim)
    assert.equal((await sorgu(`select * from storage.objects`)).length, sayi, kim)
  }
})
