-- =====================================================================
-- WEB 203 Final Projesi - 1) Veri modeli: tablolar, kısıtlar, tetikleyiciler
-- =====================================================================

create type public.kullanici_rolu as enum ('ogrenci', 'ogretmen', 'yonetici');

-- ---------------------------------------------------------------------
-- kullanicilar: her Supabase Auth hesabına karşılık gelen profil
-- ---------------------------------------------------------------------
create table public.kullanicilar (
  id     uuid primary key references auth.users (id) on delete cascade,
  ad     text not null check (btrim(ad) <> '' and char_length(ad) <= 100),
  soyad  text not null check (btrim(soyad) <> '' and char_length(soyad) <= 100),
  rol    public.kullanici_rolu not null default 'ogrenci',
  -- dersler ve kayitlar tablolarındaki (kullanıcı, rol) yabancı anahtarlarının hedefi
  constraint kullanicilar_id_rol_tekil unique (id, rol)
);

comment on table public.kullanicilar is
  'Kullanıcı profilleri. E-posta burada tutulmaz: öğrenciler öğretmenlerin yalnızca ad ve rolünü görebilir.';

-- ---------------------------------------------------------------------
-- dersler: her dersin öğretmen rolünde tam bir öğretmeni vardır
-- ---------------------------------------------------------------------
create table public.dersler (
  id            bigint generated always as identity primary key,
  kod           text not null check (btrim(kod) <> '' and char_length(kod) <= 20),
  ad            text not null check (btrim(ad) <> '' and char_length(ad) <= 200),
  aciklama      text not null default '',
  ogretmen_id   uuid not null,
  -- Sabit sütun: aşağıdaki bileşik yabancı anahtar sayesinde derse atanan
  -- kişinin rolünün 'ogretmen' olması veritabanı kısıtıyla sağlanır.
  ogretmen_rol  public.kullanici_rolu not null default 'ogretmen'
                check (ogretmen_rol = 'ogretmen'),
  olusturulma   timestamptz not null default now(),
  constraint dersler_ogretmen_fk
    foreign key (ogretmen_id, ogretmen_rol)
    references public.kullanicilar (id, rol)
    on update restrict on delete restrict
);

create index dersler_ogretmen_idx on public.dersler (ogretmen_id);

-- ---------------------------------------------------------------------
-- kayitlar: birincil anahtar aynı derse ikinci kaydı engeller
-- ---------------------------------------------------------------------
create table public.kayitlar (
  ogrenci_id    uuid not null,
  ders_id       bigint not null references public.dersler (id) on delete cascade,
  ogrenci_rol   public.kullanici_rolu not null default 'ogrenci'
                check (ogrenci_rol = 'ogrenci'),
  kayit_tarihi  timestamptz not null default now(),
  constraint kayitlar_pk primary key (ogrenci_id, ders_id),
  constraint kayitlar_ogrenci_fk
    foreign key (ogrenci_id, ogrenci_rol)
    references public.kullanicilar (id, rol)
    on update restrict on delete cascade
);

create index kayitlar_ders_idx on public.kayitlar (ders_id);

-- ---------------------------------------------------------------------
-- odevler
-- ---------------------------------------------------------------------
create table public.odevler (
  id           bigint generated always as identity primary key,
  ders_id      bigint not null references public.dersler (id) on delete cascade,
  baslik       text not null check (btrim(baslik) <> '' and char_length(baslik) <= 200),
  aciklama     text not null default '',
  son_teslim   timestamptz not null,
  olusturulma  timestamptz not null default now()
);

create index odevler_ders_idx on public.odevler (ders_id);

-- ---------------------------------------------------------------------
-- teslimler: ders kaydına değil doğrudan öğrenciye bağlıdır; bu yüzden
-- kayıt silinse de teslim ve puan korunur.
-- ---------------------------------------------------------------------
create table public.teslimler (
  id             bigint generated always as identity primary key,
  odev_id        bigint not null references public.odevler (id) on delete restrict,
  ogrenci_id     uuid not null references public.kullanicilar (id) on delete restrict,
  metin          text,
  baglanti       text,
  dosya_yolu     text,
  puan           numeric(5, 2),
  teslim_tarihi  timestamptz not null default now(),

  constraint teslimler_odev_ogrenci_tekil unique (odev_id, ogrenci_id),
  constraint teslimler_dosya_yolu_tekil unique (dosya_yolu),
  constraint teslimler_puan_araligi check (puan between 0 and 100),
  constraint teslimler_metin_veya_baglanti
    check (coalesce(btrim(metin), '') <> '' or coalesce(btrim(baglanti), '') <> ''),
  constraint teslimler_baglanti_bicimi
    check (baglanti is null or baglanti ~* '^https?://[^[:space:]]+$'),
  -- Yol her zaman <ogrenci_id>/<odev_id>/<dosya adı> biçimindedir.
  constraint teslimler_dosya_yolu_bicimi
    check (
      dosya_yolu is null
      or (
        starts_with(dosya_yolu, ogrenci_id::text || '/' || odev_id::text || '/')
        and split_part(dosya_yolu, '/', 3) <> ''
        and split_part(dosya_yolu, '/', 4) = ''
      )
    )
);

create index teslimler_ogrenci_idx on public.teslimler (ogrenci_id);

-- =====================================================================
-- Tetikleyiciler
-- =====================================================================

-- API'ye açık olmayan yardımcı şema
create schema ozel;

-- Hesap açılınca profil oluşturur. Rol, istemciden gelen veriden
-- okunmaz; her zaman 'ogrenci' olur.
create function ozel.yeni_kullanici_profili()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.kullanicilar (id, ad, soyad, rol)
  values (
    new.id,
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'ad'), 100), ''), 'İsimsiz'),
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'soyad'), 100), ''), 'Kullanıcı'),
    'ogrenci'
  );
  return new;
end;
$$;

create trigger yeni_kullanici_profili
  after insert on auth.users
  for each row execute function ozel.yeni_kullanici_profili();

-- Teslim oluşturulurken puan boş olmalıdır.
create function ozel.teslim_puani_bos_olmali()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.puan is not null then
    raise exception 'Teslim oluşturulurken puan boş olmalıdır.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger teslim_puani_bos_olmali
  before insert on public.teslimler
  for each row execute function ozel.teslim_puani_bos_olmali();
