import { useEffect, useRef, useState } from 'react';
import { farm3d } from '../lib/farm3d.js';
import { useApp } from '../lib/app';

const STAGES = [['Ploughing', 'உழவு'], ['Growing', 'வளர்ப்பு'], ['Harvest', 'அறுவடை']];

// Scrolling through the tall section moves the farm from ploughing to harvest.
export function Farm3D() {
  const { lang, lowData } = useApp();
  const section = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const still = lowData || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = farm3d(canvas.current!, { still });
    const onScroll = () => {
      const r = section.current!.getBoundingClientRect();
      const done = Math.min(Math.max(-r.top / (r.height - window.innerHeight), 0), 0.999);
      const n = Math.floor(done * 3);
      scene.setStage(n); setStage(n);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => { window.removeEventListener('scroll', onScroll); scene.stop(); };
  }, [lowData]);

  return (
    <div ref={section} className="relative h-[240vh]">
      <div className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden">
        <canvas ref={canvas} role="img" aria-label="A farmer ploughing a field with two bullocks" className="block h-full w-full cursor-grab" />
        <p className="pointer-events-none absolute inset-x-0 bottom-6 mx-auto w-fit rounded-full bg-leaf-900/85 px-5 py-2 font-bold text-white">{STAGES[stage][lang === 'ta' ? 1 : 0]} · {stage + 1}/3</p>
      </div>
    </div>
  );
}
