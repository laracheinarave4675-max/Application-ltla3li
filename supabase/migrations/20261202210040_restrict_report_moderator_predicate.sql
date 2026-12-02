-- The report-moderator predicate is evaluated by authenticated RLS policies.
-- Do not expose its EXECUTE privilege to anonymous clients.
REVOKE ALL ON FUNCTION public.is_report_moderator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_report_moderator() TO authenticated, service_role;
