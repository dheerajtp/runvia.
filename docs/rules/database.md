# Database rules (Supabase)

- Every table has row-level security on, so nobody reads a row they should not.
- Every person sees only their own computers and tasks; the database refuses the rest, not only the app.
- One policy per operation, `to authenticated`, using `(select auth.uid())`. Index the columns policies filter on.
- Revoke grants not needed; views use `security_invoker = true` (they skip row security otherwise).
- The service-role / secret key never appears in the app or the repository.
- Tests (pgTAP in `supabase/tests/`) prove both the allowed and the refused case, including a stranger.
- Every change is a numbered file in `supabase/migrations/`, so it can be repeated. Never edit one already applied.
- Ask before creating a project, or changing the hosted database.
