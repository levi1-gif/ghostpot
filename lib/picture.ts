import { EDGE } from '../components/Ghost';
import { PAINTED } from '../components/Eyes';
import { FIGHTERS } from './data';
import { BACKS, EYES, MOODS, SKINS, bodyArt, type Look } from './look';

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// Paints a ghost's card as a picture the player can keep. It follows the card on the page, at 1080 by 1350 plus room for the neon.
export async function cardPicture(look: Look, name: string) {
  const W = 1080, H = 1350, M = 60, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = W + M * 2; c.height = H + M * 2;
  const f = FIGHTERS[look.body], skin = SKINS[look.skin].art, back = BACKS[look.back], eye = EYES[look.eye].c;
  const [body, tone, mask, far, mid] = await Promise.all([load(bodyArt(look.body)), skin ? load(`/art/${f.art}-${skin}.webp`) : null, load(`/art/mask-${FIGHTERS[look.mask].mask}.webp`), back.art ? load(`/art/${back.art}-bg.webp`) : null, back.art ? load(`/art/${back.art}-mid.webp`) : null]);
  const edge = new Path2D(); EDGE.split(' ').forEach((p, i) => { const [x, y] = p.split(',').map(Number); edge[i ? 'lineTo' : 'moveTo'](x / 100 * W, y / 125 * H); }); edge.closePath();
  g.translate(M, M);
  g.save(); g.clip(edge);
  if (far && mid) { const k = Math.max(W / far.width, H / far.height), x = (W - far.width * k) * back.at!; for (const i of [far, mid]) g.drawImage(i, x, (H - far.height * k) / 2, far.width * k, far.height * k); } else { g.fillStyle = back.css; g.fillRect(0, 0, W, H); }
  g.save(); const s = W * 1.32, k = s / 1024; g.translate(W * -0.12, 0);
  g.drawImage(body, 0, 0, s, s); if (tone) g.drawImage(tone, 0, 0, s, s);
  g.drawImage(mask, 268 * k, 150 * k, 344 * k, 462 * k);
  g.scale(k, k); g.strokeStyle = eye; g.lineCap = 'round';
  for (const [a, b] of PAINTED[MOODS[look.mood]]) for (const d of a === b ? [a] : [a, b]) { const p = new Path2D(d); g.globalAlpha = 0.3; g.lineWidth = 20; g.stroke(p); g.globalAlpha = 1; g.lineWidth = 6; g.stroke(p); }
  g.restore();
  const shade = g.createLinearGradient(0, H * 0.55, 0, H); shade.addColorStop(0, '#0e0b1100'); shade.addColorStop(1, '#0e0b11e6'); g.fillStyle = shade; g.fillRect(0, H * 0.55, W, H * 0.45);
  const font = getComputedStyle(document.body).fontFamily;
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  let size = 130; do g.font = `900 extra-condensed ${size}px ${font}`; while (g.measureText(name.toUpperCase()).width > W * 0.72 && --size > 40);
  g.fillText(name.toUpperCase(), W * 0.09, H * 0.915); g.font = `600 34px ${font}`; g.fillText('GhostCup', W * 0.09, H * 0.953);
  g.restore();
  g.strokeStyle = eye; g.shadowColor = eye; g.lineJoin = 'round'; g.lineWidth = 12;
  for (const b of [60, 22, 0]) { g.shadowBlur = b; g.stroke(edge); }
  return new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png'));
}
