// What the browser is told about every page. Only YouTube and Twitch may play inside ours, and nobody may put ours inside theirs.
const headers = [
  { key: 'x-content-type-options', value: 'nosniff' },
  { key: 'referrer-policy', value: 'strict-origin-when-cross-origin' },
  { key: 'content-security-policy', value: "frame-ancestors 'none'; frame-src https://www.youtube-nocookie.com https://player.twitch.tv; object-src 'none'; base-uri 'self'" }
];
export default {
  // Next's own floating badge sat on top of the Menu button while designing
  devIndicators: false,
  serverExternalPackages: ['@electric-sql/pglite'],
  // a picture sent as proof brings its own, stricter rules, and these would replace them
  headers: async () => [{ source: '/((?!api/owner/proofs).*)', headers }]
};
