import type { Transition } from 'motion/react';

/** The one transition (docs/design-system.md, rule 9): 160ms, no bounce. */
export const TRANSITION: Transition = { duration: 0.16, ease: [0.22, 1, 0.36, 1] };
