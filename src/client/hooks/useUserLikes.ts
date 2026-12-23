"use client";

import { likedItems } from "./likedItems.js";
import { useSoundCloudContext } from "../provider.js";
import { useSCFetch } from "./_useSCFetch.js";
import type { SCFetchOptions } from "./_useSCFetch.js";
import type { SoundCloudLiked, SoundCloudTrack, HookResult } from "../../types.js";

/**
 * Fetch tracks liked by a SoundCloud user.
 *
 * @param userId - The user ID. Pass `undefined` to skip the request.
 * @param options - Optional fetch options (`enabled`, `refreshInterval`, `retry`).
 * @returns Hook result with `data` as an array of liked `SoundCloudTrack`.
 *
 * @example
 * ```tsx
 * import { useUserLikes } from "soundcloud-api-ts-next";
 *
 * function LikedTracks({ userId }: { userId: number }) {
 *   const { data: tracks, loading } = useUserLikes(userId);
 *   if (loading) return <p>Loading...</p>;
 *   return <ul>{tracks?.map(t => <li key={t.id}>{t.title}</li>)}</ul>;
 * }
 * ```
 *
 * @see {@link useInfiniteUserLikes} for paginated results
 * @see {@link useUser} for the user profile
 */
export function useUserLikes(
  userId: string | number | undefined,
  options?: SCFetchOptions,
): HookResult<SoundCloudLiked<SoundCloudTrack>[]> {
  const { apiPrefix } = useSoundCloudContext();
  const url =
    userId != null ? `${apiPrefix}/users/${userId}/likes/tracks` : null;
  return useSCFetch<SoundCloudLiked<SoundCloudTrack>[]>(url, {
    ...options,
    transform: likedItems,
  });
}
