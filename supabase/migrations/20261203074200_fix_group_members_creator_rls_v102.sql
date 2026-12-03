-- Allow a group creator to add their own owner membership for both
-- public and private groups, while keeping ordinary self-joins public-only.
drop policy if exists group_members_insert_self on public.group_members;

create policy group_members_insert_self
on public.group_members
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    (role = 'member' and exists (
      select 1 from public.groups g
      where g.id = group_members.group_id
        and g.visibility = 'public'
    ))
    or
    (role = 'owner' and exists (
      select 1 from public.groups g
      where g.id = group_members.group_id
        and g.created_by = (select auth.uid())
    ))
  )
);
