/** Both paginated SDK responses and plain arrays are accepted. */
export function likedItems<T>(json: unknown): T[] {
  return (json as { collection?: T[] }).collection ?? (json as T[]);
}
