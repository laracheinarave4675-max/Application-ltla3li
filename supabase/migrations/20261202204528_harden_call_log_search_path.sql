-- A SECURITY DEFINER function must not inherit a mutable schema search path.
-- All application relations and auth.uid() references in this function are schema-qualified.
ALTER FUNCTION public.rim_record_call_log(uuid) SET search_path = '';
