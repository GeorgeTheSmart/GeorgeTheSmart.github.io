# Visitor log, contact form and /admin: one-time setup

The site runs on GitHub Pages, which has no server, so visits and messages are stored in a
free Supabase project. Visitors can only *add* records; only you, signed in, can read them.
Until the two settings in step 5 exist, the site works as before and simply records nothing.

1. **Create the project.** Sign up at https://supabase.com, then *New project* (the free plan is enough).
   Pick a region close to your visitors (for example Mumbai) and save the database password somewhere safe.

2. **Create the tables and functions.** In the project: *SQL Editor → New query*, paste the whole of
   [`supabase/schema.sql`](supabase/schema.sql) and press *Run*.

3. **Create your login.** *Authentication → Users → Add user → Create new user*: your email and a strong
   password, with *Auto Confirm User* ticked. Then turn sign-ups off so nobody else can make an account:
   *Authentication → Sign In / Providers → Email*: turn off *Allow new users to sign up* (and save).

4. **Make that login the admin.** Back in the SQL Editor, run (with your own email):

   ```sql
   insert into public.admins (email) values ('you@example.com');
   ```

5. **Give the site the project address.** In Supabase: *Project Settings → API* (or *Data API*), copy the
   *Project URL* and the *anon public* key. These two are meant to be public; the database rules decide
   what they can do. In GitHub: the repository → *Settings → Secrets and variables → Actions → Variables
   → New repository variable*, and add

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | the Project URL |
   | `VITE_SUPABASE_ANON_KEY` | the anon public key |

   For local development, put the same two lines in a file called `.env.local` in the project folder
   (it is ignored by git):

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

6. **Redeploy.** Push any commit, or *Actions → Deploy to GitHub Pages → Run workflow*.

Then open `/admin` on the site and sign in. Visiting `/admin` once also stops your own browser
from being counted as a visitor.

**What is stored** is described on the site's `/privacy` page. Locations (city, region, network)
are looked up from the IP address by the admin page itself using ipwho.is, so visitors' browsers
never contact a third party. Visits older than 12 months are deleted automatically every night.
