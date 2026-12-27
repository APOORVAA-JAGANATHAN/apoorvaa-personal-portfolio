# Apoorvaa GJ — Personal Portfolio (React + Vite)

Editorial portfolio built with React and Vite. Project data remains in JSON and local project management is development-only. Certificate management uses Supabase Auth, Postgres Row Level Security, and a private Supabase Storage bucket; certificate changes appear on the public portfolio without a rebuild or redeploy.

## Configure online certificate management

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/certificates.sql`](./supabase/certificates.sql). It creates the certificate table, private storage bucket, and RLS policies. Public queries can read only published rows/files; certificate writes require the admin claim.
3. In Supabase Auth, create your admin user and set its **app metadata** to:

   ```json
   { "portfolio_admin": true }
   ```

   Set this through the Supabase dashboard or a trusted server-side admin tool. Do not set it in user-editable metadata. Disable public sign-ups if only your account should exist. Sign out and back in after changing the claim.
4. Copy `.env.example` to `.env.local` for local development and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to your project values.
5. In Vercel, set the project Root Directory to `portfolio` and configure the same two environment variables for the Production, Preview, and Development environments. Redeploy once after setting them.
6. Open `/admin` on your deployed site and sign in with the Supabase admin account.

The browser uses only the Supabase anon/publishable key. This implementation does not use or require the service-role key. Do not add a service-role key to any `VITE_` variable or client-side code.

## Run locally

From the repository root:

```bash
npm run ui:dev
```

Open the portfolio at `http://localhost:5173/` and the online certificate manager at `http://localhost:5173/admin`. Supabase Auth, database access, and uploads are performed directly from the browser and are restricted by the SQL RLS policies. The `/manage` project editor remains a separate Vite-development-only utility.

Certificate files accept JPG, PNG, WebP, and PDF up to 8 MB. New certificates are published by default; unchecking **Published** keeps a certificate private. Signed file links expire after one hour and are refreshed when the public gallery loads.

## Project management

Use `/manage` while running the Vite development server to add, edit, preview, or delete projects. Project records are written to `src/data/projects.json`; uploaded project images are stored under `public/projects/`. Commit project JSON and assets when publishing project changes.

## Build and tests

From the repository root:

```bash
npm run build
npm --prefix portfolio run test:manager
npm run ui:preview
```

Certificate metadata and files live in Supabase, so adding or editing a certificate does not require editing JSON, committing assets, or redeploying Vercel.
