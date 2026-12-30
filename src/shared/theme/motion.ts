import type { Transition } from 'framer-motion';

/** Spatial spring for M3 Container Transform overlays and Bento expand layouts. */
export const M3_SPRING_SPATIAL: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.9,
};

/** Snappy spring for Navigation Drawer, ProfileMenu, pills, and shape morphing. */
export const M3_SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 36,
  mass: 0.7,
};

/** Gentle spring for subtle state reveals and list reordering. */
export const M3_SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
  mass: 1,
};
