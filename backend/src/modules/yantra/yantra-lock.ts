/**
 * Krishi Yantra — Keyed FIFO Async Mutex (In-Process Concurrency Lock)
 *
 * Yeh standalone MongoDB deployments (jahan multi-document transactions nahi chalte)
 * ke liye ek hi Node.js process mein multi-step read-modify-write workflows ko serialize karta hai
 * (jaise listing approval + provider suspension ya visible review rating recalculation).
 *
 * NOTE: Scope single-process coordination tak seemit hai; multiple servers par scale karne ke liye
 * distributed lock ya MongoDB replica-set transactions chahiye honge.
 */
const keyQueues = new Map<string, Promise<void>>();

async function acquireLock(key: string): Promise<() => void> {
  const previous = keyQueues.get(key) ?? Promise.resolve();
  let releaseFn!: () => void;
  const current = new Promise<void>((resolve) => {
    releaseFn = resolve;
  });
  const chained = previous.then(() => current);
  keyQueues.set(key, chained);

  await previous;

  return () => {
    releaseFn();
    if (keyQueues.get(key) === chained) {
      keyQueues.delete(key);
    }
  };
}

/**
 * Ek ya zyada keyed locks ko deterministic lexicographical order mein acquire karta hai
 * (taaki deadlock na ho), `fn` run karta hai, aur outcome kuch bhi ho locks reverse order mein release karta hai.
 */
export async function withKeyedLocks<T>(keys: string[], fn: () => Promise<T>): Promise<T> {
  const uniqueSortedKeys = Array.from(new Set(keys.filter(Boolean))).sort();
  const releases: Array<() => void> = [];
  try {
    for (const key of uniqueSortedKeys) {
      releases.push(await acquireLock(key));
    }
    return await fn();
  } finally {
    for (let i = releases.length - 1; i >= 0; i -= 1) {
      releases[i]();
    }
  }
}
