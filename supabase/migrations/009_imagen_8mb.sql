-- ============================================================
-- 009. IMAGEN DE PRODUCTO: LÍMITE DE 8 MB
-- Aumenta el límite del bucket "productos" de 2 MB a 8 MB por imagen.
-- Conserva la lectura pública, los tipos permitidos y las políticas
-- existentes. Migración no destructiva: no borra datos ni archivos.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 8388608,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
