-- =====================================================================
-- WEB 203 Final Projesi - 5) Haftalık slaytlar ve quizler
-- =====================================================================

-- ---------------------------------------------------------------------
-- slaytlar: dosya private bucket'ta, tabloda yalnızca yolu tutulur
-- ---------------------------------------------------------------------
create table public.slaytlar (
  id           bigint generated always as identity primary key,
  ders_id      bigint not null references public.dersler (id) on delete cascade,
  hafta        smallint not null check (hafta between 1 and 16),
  baslik       text not null check (btrim(baslik) <> '' and char_length(baslik) <= 200),
  dosya_yolu   text not null,
  olusturulma  timestamptz not null default now(),
  constraint slaytlar_dosya_yolu_tekil unique (dosya_yolu),
  -- Yol her zaman <ders_id>/<rastgele klasör>/<dosya adı> biçimindedir.
  constraint slaytlar_dosya_yolu_bicimi
    check (
      starts_with(dosya_yolu, ders_id::text || '/')
      and split_part(dosya_yolu, '/', 2) <> ''
      and split_part(dosya_yolu, '/', 4) = ''
      and split_part(dosya_yolu, '/', 3) ~* '^.+\.(pdf|ppt|pptx)$'
    )
);

create index slaytlar_ders_idx on public.slaytlar (ders_id, hafta);

-- ---------------------------------------------------------------------
-- quizler: acilis boşsa quiz taslaktır ve öğrenciye görünmez.
-- acilis ile kapanis arasında açıktır; kapanis boşsa elle kapatılana dek.
-- ---------------------------------------------------------------------
create table public.quizler (
  id           bigint generated always as identity primary key,
  ders_id      bigint not null references public.dersler (id) on delete cascade,
  hafta        smallint not null check (hafta between 1 and 16),
  baslik       text not null check (btrim(baslik) <> '' and char_length(baslik) <= 200),
  aciklama     text not null default '',
  acilis       timestamptz,
  kapanis      timestamptz,
  olusturulma  timestamptz not null default now(),
  constraint quizler_kapanis_acilistan_sonra
    check (kapanis is null or (acilis is not null and kapanis > acilis))
);

create index quizler_ders_idx on public.quizler (ders_id, hafta);

create table public.quiz_sorulari (
  id          bigint generated always as identity primary key,
  quiz_id     bigint not null references public.quizler (id) on delete cascade,
  soru        text not null check (btrim(soru) <> '' and char_length(soru) <= 2000),
  secenekler  text[] not null,
  constraint quiz_sorulari_secenekler
    check (
      array_ndims(secenekler) = 1
      and cardinality(secenekler) between 2 and 5
      and array_position(secenekler, null) is null
      and array_position(secenekler, '') is null
    )
);

create index quiz_sorulari_quiz_idx on public.quiz_sorulari (quiz_id);

-- Doğru seçenekler ayrı tablodadır: RLS satır düzeyinde çalıştığı için, soruyu
-- gören öğrencinin doğru cevabı görmemesi ancak böyle sağlanır.
create table public.quiz_anahtari (
  soru_id  bigint primary key references public.quiz_sorulari (id) on delete cascade,
  dogru    smallint not null check (dogru between 1 and 5)
);

-- Teslimler gibi ders kaydına değil öğrenciye bağlıdır: kayıt silinse de puan korunur.
create table public.quiz_katilimlari (
  id              bigint generated always as identity primary key,
  quiz_id         bigint not null references public.quizler (id) on delete restrict,
  ogrenci_id      uuid not null references public.kullanicilar (id) on delete restrict,
  puan            numeric(5, 2) not null check (puan between 0 and 100),
  katilim_tarihi  timestamptz not null default now(),
  constraint quiz_katilimlari_tekil unique (quiz_id, ogrenci_id)
);

create index quiz_katilimlari_ogrenci_idx on public.quiz_katilimlari (ogrenci_id);

create table public.quiz_yanitlari (
  katilim_id  bigint not null references public.quiz_katilimlari (id) on delete cascade,
  soru_id     bigint not null references public.quiz_sorulari (id) on delete restrict,
  secilen     smallint not null check (secilen between 1 and 5),
  constraint quiz_yanitlari_pk primary key (katilim_id, soru_id)
);

create index quiz_yanitlari_soru_idx on public.quiz_yanitlari (soru_id);

-- =====================================================================
-- Politikalarda kullanılan yardımcı işlevler (yalnızca oturumdaki kullanıcı hakkında)
-- =====================================================================
create function ozel.quiz_acik(p_quiz_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.quizler q
    where q.id = p_quiz_id
      and q.acilis <= now()
      and (q.kapanis is null or q.kapanis > now())
  );
$$;

create function ozel.quiz_kapandi(p_quiz_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.quizler q where q.id = p_quiz_id and q.kapanis <= now()
  );
$$;

create function ozel.quiz_taslak(p_quiz_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.quizler q where q.id = p_quiz_id and q.acilis is null
  );
$$;

create function ozel.quize_katildim(p_quiz_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.quiz_katilimlari k
    where k.quiz_id = p_quiz_id and k.ogrenci_id = auth.uid()
  );
$$;

create function ozel.quizin_dersine_kayitliyim(p_quiz_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.quizler q
    join public.kayitlar k on k.ders_id = q.ders_id
    where q.id = p_quiz_id and k.ogrenci_id = auth.uid()
  );
$$;

create function ozel.quizin_ogretmeniyim(p_quiz_id bigint)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.quizler q
    join public.dersler d on d.id = q.ders_id
    where q.id = p_quiz_id and d.ogretmen_id = auth.uid()
  );
$$;

create function ozel.sorunun_quizi(p_soru_id bigint)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select s.quiz_id from public.quiz_sorulari s where s.id = p_soru_id;
$$;

-- Yolun ilk klasörü, oturumdaki öğretmenin şu anda verdiği bir ders mi?
create function ozel.slayt_klasoru_benim(p_yol text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select ozel.rolum() = 'ogretmen'
    and case
      when split_part(p_yol, '/', 1) ~ '^[0-9]{1,15}$'
        then ozel.dersin_ogretmeniyim(split_part(p_yol, '/', 1)::bigint)
      else false
    end;
$$;

revoke all on function
  ozel.quiz_acik(bigint), ozel.quiz_kapandi(bigint), ozel.quiz_taslak(bigint),
  ozel.quize_katildim(bigint), ozel.quizin_dersine_kayitliyim(bigint),
  ozel.quizin_ogretmeniyim(bigint), ozel.sorunun_quizi(bigint), ozel.slayt_klasoru_benim(text)
  from public;
grant execute on function
  ozel.quiz_acik(bigint), ozel.quiz_kapandi(bigint), ozel.quiz_taslak(bigint),
  ozel.quize_katildim(bigint), ozel.quizin_dersine_kayitliyim(bigint),
  ozel.quizin_ogretmeniyim(bigint), ozel.sorunun_quizi(bigint), ozel.slayt_klasoru_benim(text)
  to authenticated;

-- Sorusu olmayan quiz açılamaz; açılmış quizin açılış zamanı değiştirilemez.
create function ozel.quiz_acilis_denetimi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.acilis is distinct from old.acilis then
    if old.acilis <= now() then
      raise exception 'Açılmış quizin açılış zamanı değiştirilemez.' using errcode = 'QZ003';
    end if;
    if new.acilis is not null
       and not exists (select 1 from public.quiz_sorulari s where s.quiz_id = new.id)
    then
      raise exception 'Sorusu olmayan quiz açılamaz.' using errcode = 'QZ002';
    end if;
  end if;
  return new;
end;
$$;

create trigger quiz_acilis_denetimi
  before update on public.quizler
  for each row execute function ozel.quiz_acilis_denetimi();

revoke all on function ozel.quiz_acilis_denetimi() from public;

-- =====================================================================
-- Yetkiler: soru, doğru cevap, katılım ve yanıtlar doğrudan eklenemez;
-- yalnızca aşağıdaki soru_ekle ve quiz_gonder işlevleriyle oluşur.
-- =====================================================================
revoke all on public.slaytlar, public.quizler, public.quiz_sorulari,
              public.quiz_anahtari, public.quiz_katilimlari, public.quiz_yanitlari
  from public, anon, authenticated;

grant select on public.slaytlar, public.quizler, public.quiz_sorulari,
                public.quiz_anahtari, public.quiz_katilimlari, public.quiz_yanitlari
  to authenticated;

grant insert (ders_id, hafta, baslik, dosya_yolu)  on public.slaytlar      to authenticated;
grant delete                                       on public.slaytlar      to authenticated;
grant insert (ders_id, hafta, baslik, aciklama)    on public.quizler       to authenticated;
grant update (acilis, kapanis)                     on public.quizler       to authenticated;
grant delete                                       on public.quizler       to authenticated;
grant delete                                       on public.quiz_sorulari to authenticated;

alter table public.slaytlar         enable row level security;
alter table public.quizler          enable row level security;
alter table public.quiz_sorulari    enable row level security;
alter table public.quiz_anahtari    enable row level security;
alter table public.quiz_katilimlari enable row level security;
alter table public.quiz_yanitlari   enable row level security;

-- ---------------------------------------------------------------------
-- slaytlar
-- ---------------------------------------------------------------------
create policy "ogrenci kayitli oldugu derslerin slaytlarini gorur" on public.slaytlar
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ozel.derse_kayitliyim(ders_id));

create policy "ogretmen kendi derslerinin slaytlarini gorur" on public.slaytlar
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "yonetici butun slaytlari gorur" on public.slaytlar
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "ogretmen kendi dersine slayt ekler" on public.slaytlar
  for insert to authenticated
  with check ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "ogretmen kendi dersinin slaytini siler" on public.slaytlar
  for delete to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

-- ---------------------------------------------------------------------
-- quizler: öğrenci taslakları görmez
-- ---------------------------------------------------------------------
create policy "ogrenci kayitli oldugu derslerin quizlerini gorur" on public.quizler
  for select to authenticated
  using (
    (select ozel.rolum()) = 'ogrenci'
    and acilis is not null
    and ozel.derse_kayitliyim(ders_id)
  );

create policy "ogrenci katildigi quizleri gorur" on public.quizler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ozel.quize_katildim(id));

create policy "ogretmen kendi derslerinin quizlerini gorur" on public.quizler
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "yonetici butun quizleri gorur" on public.quizler
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "ogretmen kendi dersine quiz ekler" on public.quizler
  for insert to authenticated
  with check ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "ogretmen kendi dersinin quizini acar ve kapatir" on public.quizler
  for update to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id))
  with check ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

create policy "ogretmen kendi dersinin quizini siler" on public.quizler
  for delete to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.dersin_ogretmeniyim(ders_id));

-- ---------------------------------------------------------------------
-- quiz_sorulari: öğrenci soruları quiz açıkken ya da quize katıldıysa görür
-- ---------------------------------------------------------------------
create policy "ogrenci acik quizin sorularini gorur" on public.quiz_sorulari
  for select to authenticated
  using (
    (select ozel.rolum()) = 'ogrenci'
    and (
      ozel.quize_katildim(quiz_id)
      or (ozel.quiz_acik(quiz_id) and ozel.quizin_dersine_kayitliyim(quiz_id))
    )
  );

create policy "ogretmen kendi quizlerinin sorularini gorur" on public.quiz_sorulari
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.quizin_ogretmeniyim(quiz_id));

create policy "yonetici butun sorulari gorur" on public.quiz_sorulari
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

create policy "ogretmen taslak quizin sorusunu siler" on public.quiz_sorulari
  for delete to authenticated
  using (
    (select ozel.rolum()) = 'ogretmen'
    and ozel.quizin_ogretmeniyim(quiz_id)
    and ozel.quiz_taslak(quiz_id)
  );

-- ---------------------------------------------------------------------
-- quiz_anahtari: öğrenci doğru cevapları, katıldığı quiz kapandıktan sonra görür
-- ---------------------------------------------------------------------
create policy "ogrenci katildigi quiz kapaninca dogru cevaplari gorur" on public.quiz_anahtari
  for select to authenticated
  using (
    (select ozel.rolum()) = 'ogrenci'
    and ozel.quize_katildim(ozel.sorunun_quizi(soru_id))
    and ozel.quiz_kapandi(ozel.sorunun_quizi(soru_id))
  );

create policy "ogretmen kendi quizlerinin dogru cevaplarini gorur" on public.quiz_anahtari
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.quizin_ogretmeniyim(ozel.sorunun_quizi(soru_id)));

create policy "yonetici butun dogru cevaplari gorur" on public.quiz_anahtari
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

-- ---------------------------------------------------------------------
-- quiz_katilimlari ve quiz_yanitlari
-- ---------------------------------------------------------------------
create policy "ogrenci kendi katilimlarini gorur" on public.quiz_katilimlari
  for select to authenticated
  using ((select ozel.rolum()) = 'ogrenci' and ogrenci_id = (select auth.uid()));

create policy "ogretmen kendi quizlerinin katilimlarini gorur" on public.quiz_katilimlari
  for select to authenticated
  using ((select ozel.rolum()) = 'ogretmen' and ozel.quizin_ogretmeniyim(quiz_id));

create policy "yonetici butun katilimlari gorur" on public.quiz_katilimlari
  for select to authenticated
  using ((select ozel.rolum()) = 'yonetici');

-- Alt sorgu quiz_katilimlari politikalarına tabidir: katılımı gören yanıtlarını da görür.
create policy "katilimi gorebilen yanitlarini gorur" on public.quiz_yanitlari
  for select to authenticated
  using (exists (select 1 from public.quiz_katilimlari k where k.id = katilim_id));

-- =====================================================================
-- API işlevleri
-- =====================================================================

-- Soruyu doğru cevabıyla birlikte ekler. Yalnızca dersin öğretmeni, quiz taslakken.
create function public.soru_ekle(p_quiz_id bigint, p_soru text, p_secenekler text[], p_dogru integer)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_acilis timestamptz;
  v_soru_id bigint;
begin
  if ozel.rolum() is distinct from 'ogretmen' or not ozel.quizin_ogretmeniyim(p_quiz_id) then
    raise exception 'Bu quize soru ekleme yetkiniz yok.' using errcode = 'insufficient_privilege';
  end if;

  select q.acilis into v_acilis from public.quizler q where q.id = p_quiz_id for update;
  if v_acilis is not null then
    raise exception 'Açılmış quize soru eklenemez.' using errcode = 'QZ003';
  end if;
  if coalesce(p_dogru, 0) < 1 or p_dogru > coalesce(cardinality(p_secenekler), 0) then
    raise exception 'Doğru cevap, seçeneklerden biri olmalıdır.' using errcode = 'check_violation';
  end if;

  insert into public.quiz_sorulari (quiz_id, soru, secenekler)
  values (p_quiz_id, p_soru, p_secenekler)
  returning id into v_soru_id;
  insert into public.quiz_anahtari (soru_id, dogru) values (v_soru_id, p_dogru);
  return v_soru_id;
end;
$$;

-- Öğrencinin yanıtlarını ({"<soru_id>": <seçenek sırası>}) kaydeder ve puanı
-- veritabanında hesaplar; istemci puan gönderemez. Boş bırakılan soru yanlış sayılır.
create function public.quiz_gonder(p_quiz_id bigint, p_yanitlar jsonb)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  v_puan numeric(5, 2);
  v_katilim_id bigint;
begin
  if ozel.rolum() is distinct from 'ogrenci' or not ozel.quizin_dersine_kayitliyim(p_quiz_id) then
    raise exception 'Bu quizin dersine kayıtlı değilsiniz.' using errcode = 'insufficient_privilege';
  end if;
  if not ozel.quiz_acik(p_quiz_id) then
    raise exception 'Quiz açık değil.' using errcode = 'QZ001';
  end if;
  if jsonb_typeof(p_yanitlar) is distinct from 'object' then
    raise exception 'Yanıtlar geçerli değil.' using errcode = 'invalid_text_representation';
  end if;
  if exists (
    select 1 from public.quiz_sorulari s
    where s.quiz_id = p_quiz_id
      and (p_yanitlar ->> s.id::text)::integer not between 1 and cardinality(s.secenekler)
  ) then
    raise exception 'Yanıt, seçeneklerden biri olmalıdır.' using errcode = 'check_violation';
  end if;

  select round(100.0 * count(*) filter (where (p_yanitlar ->> s.id::text)::integer = a.dogru) / count(*), 2)
  into v_puan
  from public.quiz_sorulari s
  join public.quiz_anahtari a on a.soru_id = s.id
  where s.quiz_id = p_quiz_id;

  insert into public.quiz_katilimlari (quiz_id, ogrenci_id, puan)
  values (p_quiz_id, auth.uid(), v_puan)
  returning id into v_katilim_id;

  insert into public.quiz_yanitlari (katilim_id, soru_id, secilen)
  select v_katilim_id, s.id, (p_yanitlar ->> s.id::text)::integer
  from public.quiz_sorulari s
  where s.quiz_id = p_quiz_id and p_yanitlar ->> s.id::text is not null;

  return v_puan;
end;
$$;

-- Katılan öğrencilerin adları (teslim_sahipleri ile aynı gerekçe: kaydı silinmiş olabilir).
create function public.quiz_katilanlar(p_quiz_id bigint)
returns table (katilim_id bigint, ad text, soyad text)
language sql stable security definer set search_path = ''
as $$
  select k.id, u.ad, u.soyad
  from public.quiz_katilimlari k
  join public.kullanicilar u on u.id = k.ogrenci_id
  where k.quiz_id = p_quiz_id
    and (
      ozel.rolum() = 'yonetici'
      or (ozel.rolum() = 'ogretmen' and ozel.quizin_ogretmeniyim(p_quiz_id))
    );
$$;

revoke all on function
  public.soru_ekle(bigint, text, text[], integer),
  public.quiz_gonder(bigint, jsonb),
  public.quiz_katilanlar(bigint)
  from public, anon;
grant execute on function
  public.soru_ekle(bigint, text, text[], integer),
  public.quiz_gonder(bigint, jsonb),
  public.quiz_katilanlar(bigint)
  to authenticated;

-- =====================================================================
-- Slayt dosyaları: private bucket ve politikaları
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ders-slaytlari', 'ders-slaytlari', false, 52428800, -- 50 MB
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Alt sorgu slaytlar tablosunun politikalarına tabidir: slaytı gören dosyasını da görür.
create policy "slayti gorebilen dosyasini gorur" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ders-slaytlari'
    and (
      exists (select 1 from public.slaytlar s where s.dosya_yolu = storage.objects.name)
      or ozel.slayt_klasoru_benim(name)
    )
  );

create policy "ogretmen kendi dersine slayt dosyasi yukler" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ders-slaytlari' and ozel.slayt_klasoru_benim(name));

create policy "ogretmen kendi dersinin slayt dosyasini siler" on storage.objects
  for delete to authenticated
  using (bucket_id = 'ders-slaytlari' and ozel.slayt_klasoru_benim(name));
