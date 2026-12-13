import { motion } from 'motion/react';
import { useStore } from '../../store';

/** Slowly drifting theme-colored light behind the (optionally translucent) workbench. */
export function AmbientGlow() {
  const glow = useStore((s) => s.flair.glow);
  const speed = useStore((s) => s.flair.animSpeed);
  const drift = speed > 0;
  const duration = 26 / Math.max(speed, 0.25);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: glow ? 'var(--mc-glow-strength)' : 0, transition: 'opacity 400ms' }}>
      <motion.div
        className="absolute -top-1/4 -left-1/4 h-[70vh] w-[70vw] rounded-full blur-[120px]"
        style={{ background: 'radial-gradient(circle, var(--mc-glow-1), transparent 65%)' }}
        animate={drift ? { x: ['0%', '18%', '-6%', '0%'], y: ['0%', '12%', '24%', '0%'] } : undefined}
        transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-1/4 -bottom-1/3 h-[75vh] w-[65vw] rounded-full blur-[130px]"
        style={{ background: 'radial-gradient(circle, var(--mc-glow-2), transparent 65%)' }}
        animate={drift ? { x: ['0%', '-16%', '8%', '0%'], y: ['0%', '-14%', '-4%', '0%'] } : undefined}
        transition={{ duration: duration * 1.3, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}
