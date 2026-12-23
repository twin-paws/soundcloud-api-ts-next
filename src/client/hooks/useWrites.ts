"use client";

import { useCallback, useState } from "react";
import { SoundCloudError } from "soundcloud-api-ts";
import type {
  CreatePlaylistParams, UpdatePlaylistParams, UpdateTrackParams, UploadTrackParams,
  SoundCloudPlaylist, SoundCloudTrack, SCRouteError,
} from "../../types.js";
import { useSoundCloudContext } from "../provider.js";

function blob(data: UploadTrackParams["asset_data"]) {
  return data instanceof Blob ? data : new Blob([new Uint8Array(data)]);
}

function uploadBody({ asset_data, artwork_data, filename, ...fields }: UploadTrackParams) {
  const form = new FormData();
  const audio = blob(asset_data);
  form.append("track[asset_data]", audio, filename ?? (audio instanceof File ? audio.name : "audio"));
  if (artwork_data) form.append("track[artwork_data]", blob(artwork_data));
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(`track[${key}]`, String(value));
  }
  return form;
}

function metadataBody({ artwork_data, ...fields }: UpdateTrackParams | CreatePlaylistParams) {
  if (!artwork_data) return JSON.stringify(fields);
  const form = new FormData();
  form.append("metadata", JSON.stringify(fields));
  form.append("artwork_data", artwork_data);
  return form;
}

function useWrite() {
  const { apiPrefix, accessToken } = useSoundCloudContext();
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const send = useCallback(async <T>(method: "POST" | "PUT", path: string, body: FormData | string): Promise<T> => {
    setPending(n => n + 1);
    setError(null);
    try {
      if (!accessToken) throw new Error("Not authenticated");
      const headers = new Headers({ Authorization: `Bearer ${accessToken}` });
      if (typeof body === "string") headers.set("Content-Type", "application/json");
      const response = await fetch(apiPrefix + path, { method, headers, body });
      if (!response.ok) {
        const detail: Partial<SCRouteError> = await response.json().catch(() => ({}));
        throw new SoundCloudError(response.status, response.statusText, {
          message: detail.message, error_code: detail.errorCode, resume_at: detail.resume_at,
        });
      }
      return await response.json();
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setPending(n => n - 1);
    }
  }, [apiPrefix, accessToken]);
  return { send, loading: pending > 0, error };
}

/** Upload audio and optional artwork as an authenticated user. */
export function useUploadTrack() {
  const { send, ...state } = useWrite();
  const uploadTrack = useCallback((params: UploadTrackParams) =>
    send<SoundCloudTrack>("POST", "/tracks", uploadBody(params)), [send]);
  return { uploadTrack, ...state };
}

/** Update track metadata, quiet mode or artwork. */
export function useUpdateTrack() {
  const { send, ...state } = useWrite();
  const updateTrack = useCallback((id: string | number, params: UpdateTrackParams) =>
    send<SoundCloudTrack>("PUT", `/tracks/${id}`, metadataBody(params)), [send]);
  return { updateTrack, ...state };
}

/** Create a playlist with optional artwork. */
export function useCreatePlaylist() {
  const { send, ...state } = useWrite();
  const createPlaylist = useCallback((params: CreatePlaylistParams) =>
    send<SoundCloudPlaylist>("POST", "/playlists", metadataBody(params)), [send]);
  return { createPlaylist, ...state };
}

/** Update a playlist's metadata and tracks. */
export function useUpdatePlaylist() {
  const { send, ...state } = useWrite();
  const updatePlaylist = useCallback((id: string | number, params: UpdatePlaylistParams) =>
    send<SoundCloudPlaylist>("PUT", `/playlists/${id}`, JSON.stringify(params)), [send]);
  return { updatePlaylist, ...state };
}
