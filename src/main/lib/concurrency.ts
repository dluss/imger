export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onComplete?: (item: T, index: number, completed: number) => void
): Promise<R[]> {
  if (items.length === 0) return []
  const results = new Array<R>(items.length)
  let nextIndex = 0
  let completed = 0

  const run = async () => {
    while (true) {
      const index = nextIndex++
      if (index >= items.length) return
      const item = items[index]
      results[index] = await worker(item, index)
      completed += 1
      onComplete?.(item, index, completed)
    }
  }

  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), items.length) }, run))
  return results
}

export function createLimiter(limit: number) {
  const maximum = Math.max(1, Math.floor(limit))
  const waiting: Array<() => void> = []
  let active = 0

  const release = () => {
    active -= 1
    waiting.shift()?.()
  }

  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= maximum) {
      await new Promise<void>((resolve) => waiting.push(resolve))
    }
    active += 1
    try {
      return await task()
    } finally {
      release()
    }
  }
}
