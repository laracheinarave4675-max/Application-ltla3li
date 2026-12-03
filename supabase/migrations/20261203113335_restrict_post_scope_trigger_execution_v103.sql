-- Restrict direct invocation of the internal write-scope trigger.
REVOKE ALL ON FUNCTION private.guard_post_scope_v103() FROM PUBLIC,anon,authenticated;
