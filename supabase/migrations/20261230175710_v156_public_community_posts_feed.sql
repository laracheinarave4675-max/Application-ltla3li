-- v156: public community posts are visible in Home; private community posts remain member-only.
CREATE OR REPLACE FUNCTION private.can_read_post(target_post_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  post_row record;
  viewer uuid := (SELECT auth.uid());
  is_friend boolean;
BEGIN
  IF viewer IS NULL OR target_post_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT p.id,p.author_id,p.visibility,p.status,p.page_id,p.group_id
    INTO post_row
    FROM public.posts AS p
   WHERE p.id = target_post_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF post_row.author_id = viewer THEN
    RETURN true;
  END IF;

  IF post_row.status <> 'published' THEN
    RETURN false;
  END IF;

  IF post_row.page_id IS NOT NULL THEN
    RETURN post_row.visibility = 'public'
       AND post_row.group_id IS NULL
       AND EXISTS (
         SELECT 1 FROM public.pages AS pg
          WHERE pg.id = post_row.page_id
            AND pg.status = 'published'
       );
  END IF;

  IF post_row.group_id IS NOT NULL THEN
    RETURN post_row.visibility = 'group'
       AND EXISTS (
         SELECT 1
           FROM public.groups AS g
          WHERE g.id = post_row.group_id
            AND g.group_kind = 'community'
            AND (g.visibility = 'public' OR private.is_group_member(g.id))
       );
  END IF;

  IF NOT private.can_view_profile(post_row.author_id) THEN
    RETURN false;
  END IF;

  IF post_row.visibility = 'public' THEN
    RETURN true;
  END IF;

  IF post_row.visibility IN ('friends','friends_except','specific_friends') THEN
    is_friend := private.are_friends(post_row.author_id,viewer);
    IF NOT is_friend THEN
      RETURN false;
    END IF;

    IF EXISTS (
      SELECT 1
        FROM public.friend_restrictions AS r
       WHERE r.owner_id = post_row.author_id
         AND r.restricted_id = viewer
    ) THEN
      RETURN false;
    END IF;

    IF post_row.visibility = 'friends' THEN
      RETURN true;
    END IF;

    IF post_row.visibility = 'friends_except' THEN
      RETURN NOT EXISTS (
        SELECT 1 FROM public.post_audience_members AS m
         WHERE m.post_id = post_row.id
           AND m.user_id = viewer
      );
    END IF;

    RETURN EXISTS (
      SELECT 1 FROM public.post_audience_members AS m
       WHERE m.post_id = post_row.id
         AND m.user_id = viewer
    );
  END IF;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION private.can_read_post(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_read_post(uuid) TO authenticated;
