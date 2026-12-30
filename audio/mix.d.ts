export function createMix(): {
  unlock(): void;
  hit(
    from: number,
    to: number,
    seconds: number,
    volume: number,
    band?: number,
    pan?: number,
    delay?: number,
    attack?: number,
  ): void;
  layer(
    band: number,
    pan?: number,
    harmonics?: number[],
  ): (frequency: number, volume: number, smoothing?: number) => void;
};
