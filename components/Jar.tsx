import { useId } from 'react';

// The great cup with ghost eyes. The gold in its eyes rises as the places fill, from 0 to 100.
export default function Jar({ level }: { level: number }) {
  const id = useId();
  return (
    <div className="jar">
      <img src="/art/bowl-solo.webp" width={640} height={691} alt="" />
      <svg viewBox="0 0 640 691" aria-hidden="true">
        <defs><clipPath id={id}>{[238, 402].map(x => <ellipse key={x} cx={x} cy="352" rx="44" ry="76" />)}</clipPath></defs>
        {[238, 402].map(x => <g key={x}><ellipse className="socket" cx={x} cy="352" rx="51" ry="84" /><ellipse fill="#0b080d" cx={x} cy="352" rx="44" ry="76" /></g>)}
        <g clipPath={`url(#${id})`}><g className="gold" style={{ transform: `translateY(${434 - level * 1.8}px)` }}><path fill="#ff9d1f" d="M0 8Q80 -14 160 8T320 8T480 8T640 8V320H0Z" /><path fill="#ffd061" d="M0 22Q80 0 160 22T320 22T480 22T640 22V320H0Z" /></g></g>
      </svg>
    </div>
  );
}
