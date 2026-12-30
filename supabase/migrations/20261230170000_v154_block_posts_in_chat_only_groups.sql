-- v154 follow-up: prevent publishing posts to chat-only group records.
CREATE OR REPLACE FUNCTION private.guard_post_scope_v103()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.page_id IS NOT NULL THEN
    IF (TG_OP = 'INSERT' AND NEW.author_id IS DISTINCT FROM (SELECT auth.uid()))
      OR (TG_OP = 'UPDATE' AND NEW.author_id IS DISTINCT FROM OLD.author_id)
      OR NEW.visibility <> 'public'
      OR NEW.group_id IS NOT NULL
      OR NOT private.can_publish_page(NEW.page_id) THEN
      RAISE EXCEPTION 'Only Page owners, admins and content editors may publish public Page posts'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.group_id IS NOT NULL THEN
    IF NEW.visibility <> 'group'
      OR NEW.page_id IS NOT NULL
      OR NOT private.is_group_member(NEW.group_id)
      OR NOT EXISTS (
        SELECT 1
        FROM public.groups AS g
        WHERE g.id = NEW.group_id
          AND g.group_kind = 'community'
      ) THEN
      RAISE EXCEPTION 'Group posts require membership in a posting community'
        USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.visibility = 'group' THEN
    RAISE EXCEPTION 'A group post must be attached to a group'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.visibility = 'only_me'
    AND (NEW.page_id IS NOT NULL OR NEW.group_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Private personal posts cannot be published as a page or group'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;
