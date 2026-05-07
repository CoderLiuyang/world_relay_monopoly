declare module 'canvas-confetti' {
  type ConfettiOptions = {
    particleCount?: number;
    spread?: number;
    startVelocity?: number;
    origin?: { x?: number; y?: number };
    scalar?: number;
    zIndex?: number;
  };

  const confetti: (options?: ConfettiOptions) => Promise<null> | null;
  export default confetti;
}
