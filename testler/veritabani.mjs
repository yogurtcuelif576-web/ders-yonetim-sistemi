// Test veritabanı: PostgreSQL'i (PGlite) bellekte açar, Supabase'in hazır
// sağladığı rol ve şemaların testlerde gereken kısmını kurar ve
// supabase/migrations altındaki dosyaları sırayla çalıştırır.
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SUPABASE_TEMELI = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  -- Supabase'in varsayılanı: public şemasındaki yeni nesneler API rollerine açılır.
  -- Migration'ların bu geniş yetkileri gerçekten kaldırdığı böylece sınanır.
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    raw_user_meta_data jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  create schema storage;
  grant usage on schema storage to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text,
    unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  grant all on storage.objects, storage.buckets to anon, authenticated;
`

export const KIMLIK = {
  yonetici: '00000000-0000-4000-8000-000000000001',
  ogretmen1: '00000000-0000-4000-8000-000000000011',
  ogretmen2: '00000000-0000-4000-8000-000000000012',
  ogrenci1: '00000000-0000-4000-8000-000000000021', // ders1'e kayıtlı, odev1'i teslim etti
  ogrenci2: '00000000-0000-4000-8000-000000000022', // hiçbir derse kayıtlı değil
  ogrenci3: '00000000-0000-4000-8000-000000000023', // odev1'i teslim etti, sonra kaydı silindi
}

export async function veritabaniKur() {
  const db = new PGlite()
  await db.exec(SUPABASE_TEMELI)
  const klasor = new URL('../supabase/migrations/', import.meta.url)
  for (const dosya of readdirSync(klasor).sort()) {
    await db.exec(readFileSync(new URL(dosya, klasor), 'utf8'))
  }

  const k = KIMLIK
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${k.yonetici}',  'yonetici@test',  '{"ad":"Yasemin","soyad":"Yönetici"}'),
      ('${k.ogretmen1}', 'ogretmen1@test', '{"ad":"Orhan","soyad":"Öğretmen"}'),
      ('${k.ogretmen2}', 'ogretmen2@test', '{"ad":"Oya","soyad":"Öğretmen"}'),
      ('${k.ogrenci1}',  'ogrenci1@test',  '{"ad":"Ali","soyad":"Öğrenci"}'),
      ('${k.ogrenci2}',  'ogrenci2@test',  '{"ad":"Buse","soyad":"Öğrenci"}'),
      ('${k.ogrenci3}',  'ogrenci3@test',  '{"ad":"Cem","soyad":"Öğrenci"}');
    update public.kullanicilar set rol = 'yonetici' where id = '${k.yonetici}';
    update public.kullanicilar set rol = 'ogretmen' where id in ('${k.ogretmen1}', '${k.ogretmen2}');

    insert into public.dersler (kod, ad, ogretmen_id) values
      ('D1', 'Ders 1', '${k.ogretmen1}'), ('D2', 'Ders 2', '${k.ogretmen2}');
    insert into public.kayitlar (ogrenci_id, ders_id) values
      ('${k.ogrenci1}', 1), ('${k.ogrenci3}', 1);
    insert into public.odevler (ders_id, baslik, son_teslim) values
      (1, 'Ödev 1', now() + interval '7 days'),
      (1, 'Süresi geçmiş ödev', now() - interval '7 days'),
      (2, 'Başka dersin ödevi', now() + interval '7 days');
    insert into public.teslimler (odev_id, ogrenci_id, metin, dosya_yolu) values
      (1, '${k.ogrenci1}', 'Ali teslim', '${k.ogrenci1}/1/ali.pdf'),
      (1, '${k.ogrenci3}', 'Cem teslim', '${k.ogrenci3}/1/cem.pdf');
    update public.teslimler set puan = 80 where ogrenci_id = '${k.ogrenci3}';
    insert into storage.objects (bucket_id, name) values
      ('teslim-dosyalari', '${k.ogrenci3}/1/cem.pdf');
    delete from public.kayitlar where ogrenci_id = '${k.ogrenci3}';
  `)
  return db
}

const GERI_AL = Symbol('geri al')

// Verilen işlevi, istenen kullanıcının kimliğiyle Supabase'e doğrudan istek
// atılmış gibi çalıştırır ve sonunda bütün değişiklikleri geri alır.
export async function senaryo(db, islev) {
  try {
    await db.transaction(async (tx) => {
      let sayac = 0
      const sorgu = async (sql, degerler = []) => (await tx.query(sql, degerler)).rows

      // Kimlik değiştirme: null → oturum açmamış (anon), 'postgres' → Supabase paneli
      const ol = async (kim) => {
        await tx.exec('reset role')
        const id = kim === 'postgres' || kim === null ? '' : KIMLIK[kim]
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [id])
        if (kim === null) await tx.exec('set local role anon')
        else if (kim !== 'postgres') await tx.exec('set local role authenticated')
      }

      // Sorgunun hata vermesini bekler; hatanın kodunu ve iletisini döndürür.
      const hata = async (sql, degerler = []) => {
        const nokta = `n${++sayac}`
        await tx.exec(`savepoint ${nokta}`)
        try {
          await tx.query(sql, degerler)
        } catch (e) {
          await tx.exec(`rollback to savepoint ${nokta}`)
          return e
        }
        throw new Error(`Reddedilmesi gereken sorgu kabul edildi: ${sql}`)
      }

      await islev({ sorgu, ol, hata })
      throw GERI_AL
    })
  } catch (e) {
    if (e !== GERI_AL) throw e
  }
}
