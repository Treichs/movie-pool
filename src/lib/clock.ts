/** Wrapped so a test can replace the time and the pause without waiting. */
export const clock = {
  now: () => Date.now(),
  sleep: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
};
