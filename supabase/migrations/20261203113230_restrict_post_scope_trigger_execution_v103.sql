-- Do not expose the internal trigger function through SQL execution grants.
REVOKE ALL ON FUNCTION private.guard_post_scope_v103() FROM PUBLIC,anon,authenticated;
