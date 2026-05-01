# Calendar Todo

A simple calendar and todo list built as a static website with Supabase.

## Features

- Monthly calendar with selected-day view
- Add, complete, and delete todos
- Supabase persistence when configured in the page
- Browser local storage fallback for quick local testing

## Supabase Setup

Run the SQL in `supabase/schema.sql` in your Supabase project, then set your public Supabase URL and anon key in `app.js`:

```text
SUPABASE_URL
SUPABASE_ANON_KEY
```

For a private per-user app, add authentication and replace the public policies with user-scoped policies.

## Local Development

Open `index.html` in your browser.
