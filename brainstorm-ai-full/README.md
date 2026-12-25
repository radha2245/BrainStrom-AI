# BrainStorm AI

## Run it
1. Supabase dashboard > SQL Editor: paste all of `supabase/migrations/001_init.sql` and Run. Safe to run again.
2. Check `config.js` has your Project URL and anon key.
3. Copy `.env.example` to `.env` and set `OPENROUTER_API_KEY`.
4. Run `npm start` (Node 18+), then open http://127.0.0.1:3000

Do not use `npx serve`, Live Server or double-click index.html: AI needs server.js, and `npx serve` can expose `.env`.

## Email confirmation
Supabase's built-in mailer only sends to members of your Supabase organization, about 2 per hour.

- Hackathon demo: Authentication > Sign In / Providers > Email > turn **Confirm email** off.
- Real emails: Authentication > Emails > SMTP Settings, add a custom SMTP provider (e.g. Brevo, Resend).
- Authentication > URL Configuration: Site URL `http://127.0.0.1:3000` (your live URL once deployed).

To unlock accounts already stuck as unconfirmed (test projects only), run in SQL Editor:

    update auth.users set email_confirmed_at = now() where email_confirmed_at is null;

## Where data is
- Accounts: Authentication > Users (passwords are hashed).
- Email and last login: Table Editor > profiles.
- Notes: board_elements. Plans: projects.

## Deploying
server.js does not run on static Vercel hosting. Deploy the AI function first:

    npx supabase login
    npx supabase link --project-ref YOUR_REF
    npx supabase secrets set --env-file .env
    npx supabase functions deploy ai
    npx vercel

## Limitations
Anyone with the invite link can join as editor. One owned board per user.
