import type { Transition } from 'motion/react';

/** The house spring used for every panel, drawer, modal and toast. */
export const BASE_SPRING = { type: 'spring', stiffness: 400, damping: 32 } as const;

/**
 * Scales the house spring by the Flair "animation speed" setting.
 * Multiplying stiffness by s² and damping by s keeps the same feel (damping
 * ratio) while making the motion s× faster. s = 0 disables animation.
 */
export function springFor(speed: number): Transition {
  if (speed <= 0) return { duration: 0 };
  return { type: 'spring', stiffness: BASE_SPRING.stiffness * speed * speed, damping: BASE_SPRING.damping * speed };
}
