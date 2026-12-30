import React, { createContext, useContext } from 'react';

const MotionContext = createContext(false);

export function MotionProvider({ reduced, children }: { reduced: boolean; children: React.ReactNode }) {
  return <MotionContext.Provider value={reduced}>{children}</MotionContext.Provider>;
}

/** True when animations should be skipped or shortened (system reduce-motion OR in-app setting). */
export function useAppReducedMotion() {
  return useContext(MotionContext);
}
