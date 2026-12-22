'use client';

// When even the frame of the site breaks. It cannot lean on the site's styles, so it brings the little it needs with it.
export default function BrokeAll({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100svh', display: 'grid', placeItems: 'center', background: '#0e0b11', color: '#fff', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: 24 }}>
        <main style={{ display: 'grid', gap: 18, justifyItems: 'center' }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(36px, 7vw, 80px)', fontWeight: 900, textTransform: 'uppercase', lineHeight: 0.95 }}>Something broke</h1>
          <p style={{ margin: 0, maxWidth: '36ch' }}>GhostCup tripped up on our side. Try it again in a moment.</p>
          <button type="button" onClick={reset} style={{ minHeight: 56, padding: '0 36px', border: 0, background: '#ff3048', color: '#0e0b11', fontSize: 19, fontWeight: 800, cursor: 'pointer' }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
