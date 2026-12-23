-- =====================================================================
-- WEB 203 Final Projesi - 3) Dosya depolama: private bucket ve politikaları
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('teslim-dosyalari', 'teslim-dosyalari', false, 20971520) -- 20 MB
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit;

-- Görme: alt sorgu teslimler tablosunun RLS politikalarına tabidir. Böylece
-- bir dosyayı yalnızca ait olduğu teslimi görebilenler görür:
-- teslimin sahibi öğrenci, dersin o andaki öğretmeni ve yönetici.
create policy "teslimi gorebilen dosyasini gorur" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'teslim-dosyalari'
    and exists (
      select 1 from public.teslimler t
      where t.dosya_yolu = storage.objects.name
    )
  );

-- Yükleme: öğrenci yalnızca kendi tesliminde belirtilen yola dosya yükler.
create policy "ogrenci kendi teslimine dosya yukler" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teslim-dosyalari'
    and (select ozel.rolum()) = 'ogrenci'
    and exists (
      select 1 from public.teslimler t
      where t.dosya_yolu = storage.objects.name
        and t.ogrenci_id = (select auth.uid())
    )
  );

-- update ve delete politikası yoktur: yüklenen dosya değiştirilemez, silinemez.
