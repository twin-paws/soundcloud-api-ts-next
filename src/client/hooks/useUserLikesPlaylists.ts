"use client";

import { likedItems } from "./likedItems.js";
import { useSoundCloudContext } from "../provider.js";
import { useSCFetch } from "./_useSCFetch.js";
import type { SCFetchOptions } from "./_useSCFetch.js";
import type { SoundCloudLiked, SoundCloudPlaylist, HookResult } from "../../types.js";

/**
 * Playlists liked by a user
 * (`GET /users/{id}/likes/playlists`).
 *
 * @param userId - The user ID. Pass `undefined` to skip the request.
 * @param options - Optional fetch options (`enabled`, `refreshInterval`, `retry`).
 */
export function useUserLikesPlaylists(
  userId: string | number | undefined,
  options?: SCFetchOptions,
): HookResult<SoundCloudLiked<SoundCloudPlaylist>[]> {
  const { apiPrefix } = useSoundCloudContext();
  const url = userId != null ? `${apiPrefix}/users/${userId}/likes/playlists` : null;
  return useSCFetch<SoundCloudLiked<SoundCloudPlaylist>[]>(url, {
    ...options,
    transform: likedItems,
  });
}
