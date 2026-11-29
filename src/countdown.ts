export function startCountdown(options: {
  canTick: () => boolean;
  onTick: (remaining: number) => void;
  onComplete: () => void;
}): () => void {
  let remaining = 3;
  let active = true;
  options.onTick(remaining);
  const cancel = () => {
    active = false;
    clearInterval(timer);
  };
  const timer = setInterval(() => {
    if (!active || !options.canTick()) return;
    remaining -= 1;
    if (remaining === 0) {
      cancel();
      options.onComplete();
    } else options.onTick(remaining);
  }, 1000);
  return cancel;
}
