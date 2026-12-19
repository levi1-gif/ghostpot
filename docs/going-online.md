# Putting GhostPot online

Both services have a free plan that is enough to start with. You make the accounts and copy the keys yourself. Never put a key in the code, in a chat or in a screenshot.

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

People can already make accounts and play at this point. Nothing else is needed for that: accounts use an email and a password, and GhostPot sends no emails.

## 3. Live streams: LiveKit

Optional. Without it, players can still paste YouTube or Twitch links.

1. Make an account at [livekit.com](https://livekit.com) and create a project. The free plan stops when its month is used up, and charges nothing.
2. Under **Settings**, then **API keys**, open your key or create one. You need three things: the address that starts with `wss://`, the key and the secret.
3. In Vercel, add them as `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`, and deploy again.

The button appears on the Play screen of a match between two people, on a computer.

## 4. Become the owner

The owner settles disagreements, closes accounts that cheat and can look up the email behind a mask. One account can be the owner, and it gets in with a key that works once.

The code only holds the fingerprint of the key, so reading it opens nothing. This copy of the code carries the fingerprint of the key for ghostpot.vercel.app. **For your own copy, make your own key:**

```bash
node -e "const c=require('crypto'),s='ABCDEFGHJKMNPQRTUVWXY346789',k=Array.from({length:24},()=>s[c.randomInt(s.length)]).join('');console.log('Key, keep it private:',k.match(/.{4}/g).join('-'));console.log('OWNER_KEY_PRINT:',c.createHash('sha256').update(k).digest('base64url'))"
```

1. Save the key somewhere private.
2. In Vercel, add `OWNER_KEY_PRINT` with the fingerprint, and deploy again.
3. Make an account on your site, open `/owner` and type the key.

## On your own computer

Copy `.env.example` to `.env.local` and fill in only what you want to try. Git ignores `.env.local`.
