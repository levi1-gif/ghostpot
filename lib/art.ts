// Paintings come in two sizes. The browser takes the big one (art-src/sharpen.py makes it) only where the screen can show it, so phones stay quick.
const two = (name: string, w: number, sizes: string) => ({ src: `/art/${name}.webp`, srcSet: `/art/${name}.webp ${w}w, /art/${name}@2x.webp ${w * 2}w`, sizes });
// a painting that covers the screen
export const wide = (name: string) => two(name, 1344, '(max-width: 599px) 40vw, max(100vw, 178vh)');
// a person standing tall on it
export const tall = (name: string, sizes = '(max-width: 599px) 40vw, 60vw') => two(name, 1024, sizes);
export const face = (name: string, sizes = '150px') => two(name, 344, sizes);
// the same person inside a card, where the small copy is plenty
export const card = (name: string, sizes = '(max-width: 599px) 170px, 460px') => ({ src: `/art/${name}@s.webp`, srcSet: `/art/${name}@s.webp 512w, /art/${name}.webp 1024w`, sizes });
