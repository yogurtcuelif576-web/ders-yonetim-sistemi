# Ders Yönetim Sistemi

WEB 203 Veritabanı Yönetim Sistemleri final projesi. Öğrenci, öğretmen ve yönetici rolleri olan web tabanlı ders yönetim sistemi.

- **Veritabanı, kimlik doğrulama, dosya depolama:** Supabase (PostgreSQL, Auth, Storage, RLS)
- **Arayüz:** Next.js (App Router, TypeScript)
- **Yayın:** Vercel — https://ders-yonetim-sistemi.vercel.app

## Veri modeli

```mermaid
erDiagram
  kullanicilar ||--o{ dersler : "öğretmeni"
  kullanicilar ||--o{ kayitlar : "kaydolur"
  dersler ||--o{ kayitlar : ""
  dersler ||--o{ odevler : ""
  odevler ||--o{ teslimler : ""
  kullanicilar ||--o{ teslimler : "teslim eder"
```

| Tablo | Sütunlar |
| --- | --- |
| `kullanicilar` | `id` (PK, `auth.users`), `ad`, `soyad`, `rol` |
| `dersler` | `id` (PK), `kod`, `ad`, `aciklama`, `ogretmen_id`, `ogretmen_rol`, `olusturulma` |
| `kayitlar` | `ogrenci_id` + `ders_id` (PK), `kayit_tarihi` |
| `odevler` | `id` (PK), `ders_id`, `baslik`, `aciklama`, `son_teslim`, `olusturulma` |
| `teslimler` | `id` (PK), `odev_id`, `ogrenci_id`, `metin`, `baglanti`, `dosya_yolu`, `puan`, `teslim_tarihi` |

### Kuralların karşılığı olan kısıtlar

| Kural | Kısıt |
| --- | --- |
| Her dersin bir öğretmeni olmalıdır | `ogretmen_id not null` ve `(ogretmen_id, ogretmen_rol) → kullanicilar (id, rol)` bileşik yabancı anahtarı |
| Bir öğrencinin aynı ders için en fazla bir kaydı olur | `primary key (ogrenci_id, ders_id)` |
| Ödev bir derse aittir; başlık ve son teslim boş olamaz | `ders_id`, `baslik`, `son_teslim` `not null`; başlık için `check (btrim(baslik) <> '')` |
| Bir öğrencinin aynı ödev için en fazla bir teslimi olur | `unique (odev_id, ogrenci_id)` |
| Teslimde puan boştur; puan 0-100 arasındadır | `before insert` tetikleyicisi, RLS `with check (puan is null)` ve `check (puan between 0 and 100)` |

### Tasarım kararları

- **Öğretmen rolü kısıtla sağlanır.** `ogretmen_rol` sütunu hep `'ogretmen'` değerindedir ve bileşik yabancı anahtarın parçasıdır. Böylece derse öğretmen olmayan biri atanamaz ve dersi olan öğretmenin rolü, dersleri devredilmeden değiştirilemez. Diğer bütün rol değişiklikleri serbesttir: derse kayıtlı öğrencinin rolü değişince kayıt ve teslimleri korunur. Derse yalnızca öğrenci rolündeki birinin kaydedilebilmesi `kayitlar` tablosunun RLS politikalarıyla sağlanır.
- **Teslimler ders kaydına bağlı değildir.** Kayıt silinince teslim ve puan korunur, öğrenci bunları görmeye devam eder.
- **Kaydı silinen öğrencinin adı.** Öğretmen, dersine artık kayıtlı olmayan öğrencinin profilini göremez; ama teslimi, yapan öğrencinin adıyla görmelidir. `teslim_sahipleri(ders_id)` işlevi yalnızca dersin öğretmenine ve yöneticiye bu adları verir.
- **Yönetici derslerin yalnızca öğretmenini değiştirir.** Erişim tablosunda yöneticiye ders bilgisi güncelleme izni verilmediği için bu işlem veritabanında reddedilir.
- **E-posta `kullanicilar` tablosunda tutulmaz.** Öğrenciler öğretmenlerin yalnızca ad ve rolünü görebilir.
- **Silme davranışları.** Hesap silinince profil ve ders kayıtları silinir; dersi veya teslimi olan hesabın silinmesi engellenir. Teslimi olan ödev silinemez.

## Erişim kuralları

Bütün tablolarda RLS etkindir. `anon` rolünün tablolarda hiçbir yetkisi yoktur; `authenticated` rolüne yalnızca gereken işlem ve sütunlar için yetki verilir. Rol bilgisi JWT'den değil, her istekte `kullanicilar` tablosundan okunur; bu yüzden rol veya öğretmen değişikliği hemen geçerli olur.

Dosyalar private `teslim-dosyalari` bucket'ında `<ogrenci_id>/<odev_id>/<dosya>` yolunda tutulur, tabloda yalnızca yol saklanır. `storage.objects` politikaları dosyayı teslim satırına bağlar: bir dosyayı yalnızca ait olduğu teslimi görebilenler açabilir, yalnızca teslimin sahibi yükleyebilir.

## Testler

`npm test`, migration dosyalarını bellekte çalışan bir PostgreSQL'de (PGlite) kurar ve kısıtlarla erişim kurallarını her rolün kimliğiyle doğrudan SQL istekleri göndererek sınar. Supabase hesabı gerektirmez.

## Kurulum

1. Bir Supabase projesi açın.
2. SQL Editor'de `supabase/migrations` altındaki dosyaları ad sırasıyla çalıştırın.
3. **Authentication → Sign In / Providers → Email** altında **Confirm email** seçeneğini kapatın. Açık kalırsa yeni hesaplar e-posta onayı bekler.
4. `.env.example` dosyasını `.env.local` adıyla kopyalayıp proje adresini ve yayımlanabilir anahtarı yazın.
5. Uygulamayı çalıştırın:

   ```
   npm install
   npm run dev
   ```

6. Uygulamadan bir hesap açın ve ilk yöneticiyi Supabase panelinden atayın (Table Editor'de `kullanicilar.rol` sütunu ya da SQL Editor):

   ```sql
   update public.kullanicilar set rol = 'yonetici'
   where id = (select id from auth.users where email = 'yonetici@ornek.com');
   ```

Vercel'de `NEXT_PUBLIC_SUPABASE_URL` ve `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ortam değişkenlerini tanımlayın. Uygulama gizli (`secret` / `service_role`) anahtar kullanmaz.
