-- =====================================================================
-- WEB 203 Final Projesi - 2) Erişim kuralları: yetkiler ve RLS politikaları
-- =====================================================================

-- ---------------------------------------------------------------------
-- Politikalarda kullanılan yardımcı işlevler.
-- security definer olmaları, tabloların politikalarının birbirini sonsuz
-- döngüyle çağırmasını önler. Yalnızca oturumdaki kullanıcı hakkında
-- bilgi verirler ve API'ye açık olmayan "ozel" şemasındadırlar.
-- ---------------------------------------------------------------------
create function ozel.rolum()
returns public.kullanici_rolu
language sql stable security definer set search_path = ''
as $$
  select k.rol from public.kullanicilar k where k.id = auth.uid();
$$;

-- Oturumdaki kullanıcı bu derse ŞU ANDA atanmış öğretmen mi?
create function ozel.dersin_ogretmeniyim(p_ders_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.dersler d
    where d.id = p_ders_id and d.ogretmen_id = auth.uid()
  );
$$;

-- Oturumdaki öğrenci bu derse kayıtlı mı?
create function ozel.derse_kayitliyim(p_ders_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.kayitlar k
    where k.ders_id = p_ders_id and k.ogrenci_id = auth.uid()
  );
$$;

-- Bu kullanıcı, oturumdaki öğretmenin derslerinden birine kayıtlı mı?
create function ozel.ogrencim_mi(p_kullanici_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.kayitlar k
    join public.dersler d on d.id = k.ders_id
    where k.ogrenci_id = p_kullanici_id and d.ogretmen_id = auth.uid()
  );
$$;

-- Oturumdaki öğrenci bu ödeve teslim yaptı mı?
create function ozel.odeve_teslim_yaptim(p_odev_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.teslimler t
    where t.odev_id = p_odev_id and t.ogrenci_id = auth.uid()
  );
$$;

-- Oturumdaki öğrenci bu ödevin dersine kayıtlı mı?
create function ozel.odevin_dersine_kayitliyim(p_odev_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.odevler o
    join public.kayitlar k on k.ders_id = o.ders_id
    where o.id = p_odev_id and k.ogrenci_id = auth.uid()
  );
$$;

-- Oturumdaki kullanıcı bu ödevin dersinin öğretmeni mi?
create function ozel.odevin_ogretmeniyim(p_odev_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.odevler o
    join public.dersler d on d.id = o.ders_id
    where o.id = p_odev_id and d.ogretmen_id = auth.uid()
  );
$$;

-- Yönetici derse yalnızca öğretmen atar; ders bilgilerini dersin öğretmeni günceller.
create function ozel.ders_guncelleme_denetimi()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if ozel.rolum() = 'yonetici'
     and (new.kod, new.ad, new.aciklama) is distinct from (old.kod, old.ad, old.aciklama)
  then
    raise exception 'Yönetici yalnızca dersin öğretmenini değiştirebilir.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger ders_guncelleme_denetimi
  before update on public.dersler
  for each row execute function ozel.ders_guncelleme_denetimi();

-- ---------------------------------------------------------------------
-- Tablo ve sütun yetkileri: önce hepsi kaldırılır, sonra yalnızca
-- gerekenler verilir. anon (oturum açmamış) rolüne hiçbir yetki verilmez.
-- ---------------------------------------------------------------------
revoke all on public.kullanicilar, public.dersler, public.kayitlar,
              public.odevler, public.teslimler
  from public, anon, authenticated;

grant select on public.kullanicilar, public.dersler, public.kayitlar,
                public.odevler, public.teslimler
  to authenticated;

grant update (rol)                                       on public.kullanicilar to authenticated;
grant insert (kod, ad, aciklama, ogretmen_id)            on public.dersler      to authenticated;
grant update (kod, ad, aciklama, ogretmen_id)            on public.dersler      to authenticated;
grant insert (ogrenci_id, ders_id)                       on public.kayitlar     to authenticated;
grant delete                                             on public.kayitlar     to authenticated;
grant insert (ders_id, baslik, aciklama, son_teslim)     on public.odevler      to authenticated;
grant insert (odev_id, ogrenci_id, metin, baglanti, dosya_yolu, puan)
                                                         on public.teslimler    to authenticated;
grant update (puan)                                      on public.teslimler    to authenticated;

revoke all on schema ozel from public;
grant usage on schema ozel to authenticated;
revoke all on all functions in schema ozel from public;
grant execute on function
  ozel.rolum(),
  ozel.dersin_ogretmeniyim(bigint),
  ozel.derse_kayitliyim(bigint),
  ozel.ogrencim_mi(uuid),
  ozel.odeve_teslim_yaptim(bigint),
  ozel.odevin_dersine_kayitliyim(bigint),
  ozel.odevin_ogretmeniyim(bigint)
  to authenticated;

-- ---------------------------------------------------------------------
-- RLS bütün uygulama tablolarında etkindir
-- ---------------------------------------------------------------------
alter table public.kullanicilar enable row level security;
alter table public.dersler      enable row level security;
alter table public.kayitlar     enable row level security;
alter table public.odevler      enable row level security;
alter table public.teslimler    enable row level security;

-- ---------------------------------------------------------------------
-- kullanicilar
-- ---------------------------------------------------------------------
create policy "kendi profilini gorur" on public.kullanicilar
  for select to authenticated
  using (id = (select auth.uid()));

create policy "ogretmenleri herkes gorur" on public.kullanicilar
  for select to authenticated
  using (rol = 'ogretmen' and (select ozel.rolum()) is not null);

create policy "ogretmen kendi ogrencilerini gorur" on public.kullanicilar
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.ogrencim_mi(id));

create policy "yonetici butun profilleri gorur" on public.kullanicilar
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "yonetici rolleri degistirir" on public.kullanicilar
  for update to authenticated
  using ((select ozel.rolum()) = 'yonetici')
  with check ((select ozel.rolum()) = 'yonetici');

-- ---------------------------------------------------------------------
-- dersler
-- ---------------------------------------------------------------------
create policy "oturum acan herkes dersleri gorur" on public.dersler
  for select to authenticated
  using ((select ozel.rolum()) is not null);

create policy "ogretmen kendi adina ders acar" on public.dersler
  for insert to authenticated
  with check ((select ozel.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()));

create policy "yonetici ders acar" on public.dersler
  for insert to authenticated
  with check ((select ozel.rolum()) = 'yonetici');

-- with check, öğretmenin dersi başkasına devretmesini de engeller
create policy "ogretmen kendi dersini gunceller" on public.dersler
  for update to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()))
  with check ((select ozel.rolum()) = 'ogretmen' and ogretmen_id = (select auth.uid()));

create policy "yonetici ogretmen atar" on public.dersler
  for update to authenticated
  using ((select ozel.rolum()) = 'yonetici')
  with check ((select ozel.rolum()) = 'yonetici');

-- ---------------------------------------------------------------------
-- kayitlar
-- ---------------------------------------------------------------------
create policy "ogrenci kendi kayitlarini gorur" on public.kayitlar
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()));

create policy "ogretmen kendi derslerinin kayitlarini gorur" on public.kayitlar
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "yonetici butun kayitlari gorur" on public.kayitlar
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "ogrenci yalnizca kendisini kaydeder" on public.kayitlar
  for insert to authenticated
  with check ((select ozel.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()));

create policy "yonetici ogrenci kaydeder" on public.kayitlar
  for insert to authenticated
  with check ((select ozel.rolum()) = 'yonetici');

create policy "yonetici kayit siler" on public.kayitlar
  for delete to authenticated
  using ((select ozel.rolum()) = 'yonetici');

-- ---------------------------------------------------------------------
-- odevler
-- ---------------------------------------------------------------------
create policy "ogrenci kayitli oldugu derslerin odevlerini gorur" on public.odevler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ozel.derse_kayitliyim(ders_id));

create policy "ogrenci teslim yaptigi odevleri gorur" on public.odevler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ozel.odeve_teslim_yaptim(id));

create policy "ogretmen kendi derslerinin odevlerini gorur" on public.odevler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "yonetici butun odevleri gorur" on public.odevler
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "ogretmen kendi dersine odev ekler" on public.odevler
  for insert to authenticated
  with check ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

-- ---------------------------------------------------------------------
-- teslimler
-- ---------------------------------------------------------------------
create policy "ogrenci kendi teslimlerini gorur" on public.teslimler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()));

create policy "ogretmen kendi derslerindeki teslimleri gorur" on public.teslimler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.odevin_ogretmeniyim(odev_id));

create policy "yonetici butun teslimleri gorur" on public.teslimler
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "ogrenci kayitli oldugu dersin odevine teslim ekler" on public.teslimler
  for insert to authenticated
  with check (
    (select ozel.rolum()) = 'ogrenci'
    and ogrenci_id = (select auth.uid())
    and puan is null
    and ozel.odevin_dersine_kayitliyim(odev_id)
  );

create policy "ogretmen kendi derslerindeki teslimleri puanlar" on public.teslimler
  for update to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.odevin_ogretmeniyim(odev_id))
  with check ((select ozel.rolum()) = 'ogretmen' and ozel.odevin_ogretmeniyim(odev_id));

-- ---------------------------------------------------------------------
-- Teslimi yapan öğrencilerin adları.
-- Kaydı silinen bir öğrencinin profili artık öğretmene görünmez (kullanicilar
-- kuralı); fakat öğretmen teslimi, yapan öğrencinin adıyla görmeye devam
-- etmelidir. Bu işlev profil politikasını genişletmeden yalnızca dersin
-- öğretmenine (ve yöneticiye) teslim sahiplerinin adını verir.
-- ---------------------------------------------------------------------
create function public.teslim_sahipleri(p_ders_id bigint)
returns table (teslim_id bigint, ad text, soyad text)
language sql stable security definer set search_path = ''
as $$
  select t.id, k.ad, k.soyad
  from public.teslimler t
  join public.odevler o on o.id = t.odev_id
  join public.kullanicilar k on k.id = t.ogrenci_id
  where o.ders_id = p_ders_id
    and (
      ozel.rolum() = 'yonetici'
      or (ozel.rolum() = 'ogretmen' and ozel.dersin_ogretmeniyim(p_ders_id))
    );
$$;

revoke all on function public.teslim_sahipleri(bigint) from public, anon;
grant execute on function public.teslim_sahipleri(bigint) to authenticated;
