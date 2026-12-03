-- 20261203115252 profile_managed_page_identity_v104
-- Page identity is managed through the personal profile; add Page profile essentials and publishing capabilities.
ALTER TABLE public.pages
  ADD COLUMN IF NOT EXISTS website_url text,
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS action_type text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS action_label text,
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS follower_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS featured_post_id uuid REFERENCES public.posts(id) ON DELETE SET NULL;

ALTER TABLE public.pages
  DROP CONSTRAINT IF EXISTS pages_action_type_v104_check,
  ADD CONSTRAINT pages_action_type_v104_check
    CHECK(action_type IN ('none','website','email')),
  DROP CONSTRAINT IF EXISTS pages_follower_count_v104_check,
  ADD CONSTRAINT pages_follower_count_v104_check CHECK(follower_count>=0),
  DROP CONSTRAINT IF EXISTS pages_website_url_v104_check,
  ADD CONSTRAINT pages_website_url_v104_check CHECK(website_url IS NULL OR website_url ~* '^https://'),
  DROP CONSTRAINT IF EXISTS pages_contact_email_v104_check,
  ADD CONSTRAINT pages_contact_email_v104_check CHECK(contact_email IS NULL OR contact_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  DROP CONSTRAINT IF EXISTS pages_action_url_v104_check,
  ADD CONSTRAINT pages_action_url_v104_check CHECK(
    (action_type='none' AND action_url IS NULL)
    OR (action_type='website' AND action_url ~* '^https://')
    OR (action_type='email' AND action_url ~* '^mailto:[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
  );

UPDATE public.pages p
SET follower_count=(SELECT count(*)::integer FROM public.page_followers f WHERE f.page_id=p.id)
WHERE follower_count=0;
CREATE INDEX IF NOT EXISTS pages_follower_count_v104_idx ON public.pages(follower_count DESC,created_at DESC);

CREATE OR REPLACE FUNCTION private.can_publish_page(target_page_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS(
  SELECT 1 FROM public.page_members pm
  WHERE pm.page_id=target_page_id
    AND pm.user_id=(SELECT auth.uid())
    AND pm.role IN('owner','admin','editor')
 );
$function$;
REVOKE ALL ON FUNCTION private.can_publish_page(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.can_publish_page(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.guard_post_scope_v103()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
BEGIN
 IF NEW.page_id IS NOT NULL THEN
  IF (TG_OP='INSERT' AND NEW.author_id IS DISTINCT FROM (SELECT auth.uid()))
    OR (TG_OP='UPDATE' AND NEW.author_id IS DISTINCT FROM OLD.author_id)
    OR NEW.visibility<>'public' OR NEW.group_id IS NOT NULL
    OR NOT private.can_publish_page(NEW.page_id) THEN
    RAISE EXCEPTION 'Only Page owners, admins and content editors may publish public Page posts'
      USING ERRCODE='42501';
  END IF;
 END IF;
 IF NEW.group_id IS NOT NULL THEN
  IF NEW.visibility<>'group' OR NEW.page_id IS NOT NULL
    OR NOT private.is_group_member(NEW.group_id) THEN
    RAISE EXCEPTION 'Group posts require current group membership'
      USING ERRCODE='42501';
  END IF;
 ELSIF NEW.visibility='group' THEN
  RAISE EXCEPTION 'A group post must be attached to a group'
    USING ERRCODE='23514';
 END IF;
 IF NEW.visibility='only_me' AND (NEW.page_id IS NOT NULL OR NEW.group_id IS NOT NULL) THEN
  RAISE EXCEPTION 'Private personal posts cannot be published as a page or group'
    USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.guard_post_scope_v103() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.guard_page_featured_post_v104()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
BEGIN
 IF NEW.featured_post_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM public.posts p
  WHERE p.id=NEW.featured_post_id AND p.page_id=NEW.id AND p.status='published'
 ) THEN
  RAISE EXCEPTION 'Featured post must be a published post from this Page'
    USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.guard_page_featured_post_v104() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pages_guard_featured_post_v104 ON public.pages;
CREATE TRIGGER pages_guard_featured_post_v104
 BEFORE INSERT OR UPDATE OF featured_post_id ON public.pages
 FOR EACH ROW EXECUTE FUNCTION private.guard_page_featured_post_v104();

CREATE OR REPLACE FUNCTION private.bump_page_followers_v104()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
 IF TG_OP='INSERT' THEN
  UPDATE public.pages SET follower_count=follower_count+1 WHERE id=NEW.page_id;
  RETURN NEW;
 ELSIF TG_OP='DELETE' THEN
  UPDATE public.pages SET follower_count=GREATEST(follower_count-1,0) WHERE id=OLD.page_id;
  RETURN OLD;
 END IF;
 RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION private.bump_page_followers_v104() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS page_followers_count_v104 ON public.page_followers;
CREATE TRIGGER page_followers_count_v104
 AFTER INSERT OR DELETE ON public.page_followers
 FOR EACH ROW EXECUTE FUNCTION private.bump_page_followers_v104();

-- Expose public Page metadata only; never expose the creator's personal account UUID.
REVOKE SELECT ON TABLE public.pages FROM authenticated;
GRANT SELECT(id,name,handle,category,bio,city,avatar_path,cover_path,status,created_at,updated_at,
 website_url,contact_email,action_type,action_label,action_url,follower_count,featured_post_id)
 ON TABLE public.pages TO authenticated;

-- Page identity assets use the public avatar bucket under pages/<page uuid>/...
CREATE POLICY "RIM page admins upload Page identity assets v104"
 ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(
  bucket_id='rim-avatars'
  AND (storage.foldername(name))[1]='pages'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.is_page_admin(((storage.foldername(name))[2])::uuid)
 );
CREATE POLICY "RIM page admins delete Page identity assets v104"
 ON storage.objects FOR DELETE TO authenticated
 USING(
  bucket_id='rim-avatars'
  AND (storage.foldername(name))[1]='pages'
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND private.is_page_admin(((storage.foldername(name))[2])::uuid)
 );
COMMENT ON COLUMN public.pages.follower_count IS 'Denormalized public follower count maintained by page_followers trigger.';
COMMENT ON COLUMN public.pages.featured_post_id IS 'Optional pinned public post belonging to this Page.';
COMMENT ON COLUMN public.pages.action_type IS 'Public Page call-to-action: none, website, email.';
