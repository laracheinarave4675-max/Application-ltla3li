-- Index Page identity interaction foreign keys for efficient cleanup and role checks.
CREATE INDEX IF NOT EXISTS pages_featured_post_v104_fk_idx
 ON public.pages(featured_post_id) WHERE featured_post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS post_likes_actor_page_v104_fk_idx
 ON public.post_likes(actor_page_id) WHERE actor_page_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS post_reposts_actor_page_v104_fk_idx
 ON public.post_reposts(actor_page_id) WHERE actor_page_id IS NOT NULL;
