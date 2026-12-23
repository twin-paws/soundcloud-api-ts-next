"use client";

import { likedItems } from "./likedItems.js";
import { useAuthFetch } from "./useAuthFetch.js";
import type { SoundCloudLiked, SoundCloudPlaylist, HookResult } from "../../types.js";

/**
 * Playlists liked by the authenticated user
 * (`GET /me/likes/playlists`). Only fetches when authenticated.
 */
export function useMeLikesPlaylists(): HookResult<SoundCloudLiked<SoundCloudPlaylist>[]> {
  return useAuthFetch<SoundCloudLiked<SoundCloudPlaylist>[]>("/me/likes/playlists", {
    transform: likedItems,
  });
}
