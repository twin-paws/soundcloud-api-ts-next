"use client";

import { likedItems } from "./likedItems.js";
import { useAuthFetch } from "./useAuthFetch.js";
import type { SoundCloudLiked, SoundCloudSystemPlaylist, HookResult } from "../../types.js";

/**
 * System playlists (stations) liked by the authenticated user
 * (`GET /me/likes/system-playlists`). Only fetches when authenticated.
 */
export function useMeLikesSystemPlaylists(): HookResult<SoundCloudLiked<SoundCloudSystemPlaylist>[]> {
  return useAuthFetch<SoundCloudLiked<SoundCloudSystemPlaylist>[]>("/me/likes/system-playlists", {
    transform: likedItems,
  });
}
