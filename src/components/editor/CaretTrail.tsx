import { motion, useMotionValue, useSpring, type MotionValue } from 'motion/react';
import type { editor } from 'monaco-editor';
import { useEffect } from 'react';

const GHOSTS = [
  { stiffness: 900, damping: 50, opacity: 0.55, scale: 1 },
  { stiffness: 520, damping: 42, opacity: 0.38, scale: 0.85 },
  { stiffness: 320, damping: 36, opacity: 0.26, scale: 0.7 },
  { stiffness: 200, damping: 30, opacity: 0.16, scale: 0.55 },
  { stiffness: 120, damping: 26, opacity: 0.1, scale: 0.4 },
];

function Ghost({ x, y, h, cfg }: { x: MotionValue<number>; y: MotionValue<number>; h: MotionValue<number>; cfg: (typeof GHOSTS)[number] }) {
  const sx = useSpring(x, cfg);
  const sy = useSpring(y, cfg);
  return (
    <motion.span
      className="absolute top-0 left-0 rounded-full"
      style={{
        x: sx,
        y: sy,
        height: h,
        width: 3,
        scaleY: cfg.scale,
        opacity: cfg.opacity,
        background: 'var(--mc-accent)',
        boxShadow: '0 0 12px 2px var(--mc-accent)',
      }}
    />
  );
}

/** Comet-like trail of springy ghosts that chase Monaco's caret. */
export function CaretTrail({ editor: ed }: { editor: editor.IStandaloneCodeEditor }) {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const h = useMotionValue(18);

  useEffect(() => {
    const update = () => {
      const pos = ed.getPosition();
      if (!pos) return;
      const vis = ed.getScrolledVisiblePosition(pos);
      if (!vis) return;
      x.set(vis.left);
      y.set(vis.top);
      h.set(vis.height);
    };
    update();
    const subs = [ed.onDidChangeCursorPosition(update), ed.onDidScrollChange(update), ed.onDidLayoutChange(update), ed.onDidChangeModel(update)];
    return () => subs.forEach((s) => s.dispose());
  }, [ed, x, y, h]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {GHOSTS.map((cfg, i) => (
        <Ghost key={i} x={x} y={y} h={h} cfg={cfg} />
      ))}
    </div>
  );
}
