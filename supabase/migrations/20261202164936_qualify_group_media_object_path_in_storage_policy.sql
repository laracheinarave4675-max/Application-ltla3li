DROP POLICY IF EXISTS "RIM visible groups read media" ON storage.objects;

CREATE POLICY "RIM visible groups read media"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'rim-group-media'
  AND (storage.foldername(objects.name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND EXISTS (
    SELECT 1
    FROM public.groups AS g
    WHERE g.id = ((storage.foldername(objects.name))[1])::uuid
      AND (
        g.created_by = (SELECT auth.uid())
        OR g.visibility = 'public'
        OR EXISTS (
          SELECT 1
          FROM public.group_members AS gm
          WHERE gm.group_id = g.id
            AND gm.user_id = (SELECT auth.uid())
        )
      )
  )
);
