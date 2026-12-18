# Putting GhostPot online

All three services have a free plan that is enough to start with. You make the accounts and copy the keys yourself. Never put a key in the code, in a chat or in a screenshot.

Buttons may have moved or been renamed since this was written. Look for the closest match.

## 1. The database: Neon

1. Make an account at [neon.com](https://neon.com) and create a project. Note the region you choose, because the site should run in the same one.
2. Press **Connect** and copy the **pooled** connection string. It starts with `postgresql://`.

That is your `DATABASE_URL`. The site makes its own tables the first time it runs.

## 2. The site: Vercel

1. Make an account at [vercel.com](https://vercel.com) with your GitHub account.
2. Add a new project and import this repository. Keep the settings it suggests.
3. Under **Environment Variables**, add `DATABASE_URL`.
4. Deploy, then copy the address it gives you, such as `https://ghostpot.vercel.app`.
5. Put the region nearest your database in `vercel.json`, then push. Vercel has a list of the short names, such as `iad1` for US East. Otherwise every press has to cross an ocean and back.

Guests can already play at this point.

## 3. Sign in with Google

1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a project.
2. Fill in the sign-in screen: the app's name and a support email. **People signing in can see that email**, so use one you are happy to show.
3. Create a client of type **Web application**. Under **Authorized redirect URIs**, add your address followed by `/api/auth/google/callback`:
   - `https://ghostpot.vercel.app/api/auth/google/callback`
   - `http://localhost:3000/api/auth/google/callback`, if you want to try it on your computer
4. Publish the app. Until you do, only people you list as testers can sign in.
5. In Vercel, add these and deploy again:

| Name | What to put |
|---|---|
| `GOOGLE_CLIENT_ID` | From the client you made |
| `GOOGLE_CLIENT_SECRET` | From the same place |
| `OWNER_EMAILS` | The Google email you will sign in with |
| `SITE_URL` | Your address, with no slash at the end |

Sign up with that email and `/owner` opens for you and nobody else.

## On your own computer

Copy `.env.example` to `.env.local` and fill in only what you want to try. Git ignores `.env.local`.
