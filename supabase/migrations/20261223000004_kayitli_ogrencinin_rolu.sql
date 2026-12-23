-- =====================================================================
-- WEB 203 Final Projesi - 4) Kayıtlı öğrencinin rolü değiştirilebilir
--
-- Yönetici bütün kullanıcı rollerini değiştirebilmelidir. (öğrenci, rol)
-- bileşik yabancı anahtarı, derse kayıtlı öğrencinin rolünü kilitliyordu.
-- Kayıt artık yalnızca kullanıcıya bağlıdır; kaydedilen kişinin öğrenci
-- rolünde olması kayıt eklenirken RLS politikalarıyla sağlanır.
-- =====================================================================

alter table public.kayitlar drop constraint kayitlar_ogrenci_fk;
alter table public.kayitlar drop column ogrenci_rol;
alter table public.kayitlar
  add constraint kayitlar_ogrenci_fk
  foreign key (ogrenci_id) references public.kullanicilar (id) on delete cascade;

drop policy "yonetici ogrenci kaydeder" on public.kayitlar;

create policy "yonetici ogrenci kaydeder" on public.kayitlar
  for insert to authenticated
  with check (
    (select ozel.rolum()) = 'yonetici'
    and exists (
      select 1 from public.kullanicilar k
      where k.id = kayitlar.ogrenci_id and k.rol = 'ogrenci'
    )
  );
