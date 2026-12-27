export function moveItemByIndex<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }

  const next = items.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function shuffleArray<T>(items: T[]): T[] {
  if (items.length < 2) {
    return items;
  }

  const next = items.slice();
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
  }

  const isSameOrder = next.every((item, idx) => item === items[idx]);
  if (isSameOrder) {
    const first = next[0];
    next[0] = next[1];
    next[1] = first;
  }

  return next;
}
