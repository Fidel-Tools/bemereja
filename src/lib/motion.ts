import type { Transition } from "framer-motion";

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN = [0.4, 0, 1, 1] as const;

export const TRANSITION_ENTER: Transition = {
  duration: 0.2,
  ease: EASE_OUT,
};

export const TRANSITION_EXIT: Transition = {
  duration: 0.15,
  ease: EASE_IN,
};

export const SPRING_TACTILE: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_SHEET: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 34,
};

export const TAP_SCALE = { scale: 0.97 };
export const CARD_TAP_SCALE = { scale: 0.99 };
