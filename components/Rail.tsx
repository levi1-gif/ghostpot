'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

// The scroll bar for a mouse: one slim bar on the edge, no track. Drag it, or press beside it to jump.
// Phones and tablets keep their own.
export default function Rail() {
  const el = useRef<HTMLDivElement>(null), path = usePathname();
  useEffect(() => {
    if (matchMedia('(hover: none)').matches) return;
    const rail = el.current!, bar = rail.firstElementChild as HTMLElement;
    let room = 0, run = 0, grab = -1;
    const draw = () => {
      const all = document.documentElement.scrollHeight, h = rail.clientHeight, size = Math.max(56, (h * innerHeight) / all);
      room = all - innerHeight; run = h - size;
      rail.hidden = room < 24;
      bar.style.height = `${size}px`; bar.style.transform = `translateY(${room > 0 ? Math.min(1, Math.max(0, scrollY / room)) * run : 0}px)`;
    };
    const to = (y: number) => scrollTo({ top: Math.min(1, Math.max(0, (y - rail.getBoundingClientRect().top - grab) / run)) * room, behavior: 'instant' });
    const down = (e: PointerEvent) => {
      if (e.button) return;
      e.preventDefault(); rail.setPointerCapture(e.pointerId); rail.classList.add('held');
      const b = bar.getBoundingClientRect(), on = e.clientY >= b.top && e.clientY <= b.bottom;
      grab = on ? e.clientY - b.top : b.height / 2;
      if (!on) to(e.clientY);
    };
    const drag = (e: PointerEvent) => { if (grab >= 0) to(e.clientY); }, up = () => { grab = -1; rail.classList.remove('held'); };
    const size = new ResizeObserver(draw);
    size.observe(document.body); draw();
    addEventListener('scroll', draw, { passive: true }); addEventListener('resize', draw);
    rail.addEventListener('pointerdown', down); rail.addEventListener('pointermove', drag); rail.addEventListener('lostpointercapture', up);
    return () => {
      size.disconnect(); removeEventListener('scroll', draw); removeEventListener('resize', draw);
      rail.removeEventListener('pointerdown', down); rail.removeEventListener('pointermove', drag); rail.removeEventListener('lostpointercapture', up);
    };
  }, [path]);
  return <div ref={el} className="rail" aria-hidden="true" hidden><i /></div>;
}
