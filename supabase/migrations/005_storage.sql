-- ============================================================
-- 005. SUPABASE STORAGE
-- documentos = privado (solo admin / dueño del archivo)
-- logos      = lectura pública, escritura solo admin
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('documentos', 'documentos', false, 5242880,
   array['application/pdf','image/png','image/jpeg','image/webp']),
  ('logos', 'logos', true, 2097152,
   array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- documentos ----------
drop policy if exists documentos_select on storage.objects;
create policy documentos_select on storage.objects for select to authenticated
using (
  bucket_id = 'documentos' and (
    public.es_admin() or (storage.foldername(name))[1] = auth.uid()::text
  )
);

drop policy if exists documentos_insert on storage.objects;
create policy documentos_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'documentos' and (
    public.es_admin() or (storage.foldername(name))[1] = auth.uid()::text
  )
);

drop policy if exists documentos_delete on storage.objects;
create policy documentos_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'documentos' and (
    public.es_admin() or (storage.foldername(name))[1] = auth.uid()::text
  )
);

-- ---------- logos ----------
drop policy if exists logos_lectura on storage.objects;
create policy logos_lectura on storage.objects for select to public
using (bucket_id = 'logos');

drop policy if exists logos_admin on storage.objects;
create policy logos_admin on storage.objects for all to authenticated
using (bucket_id = 'logos' and public.es_admin())
with check (bucket_id = 'logos' and public.es_admin());
