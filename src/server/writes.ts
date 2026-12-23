import { scFetch, type SoundCloudClient, type SoundCloudTrack } from "soundcloud-api-ts";
import type { SoundCloudRoutesConfig } from "../types.js";

export function writeTarget(path: string, method: string) {
  if (method === "POST" && (path === "/tracks" || path === "/playlists")) return { path };
  const match = method === "PUT" && path.match(/^\/(tracks|playlists)\/([\w:-]+)$/);
  return match ? { path: "/" + match[1], id: match[2] } : null;
}

export async function writeResource(
  target: { path: string; id?: string },
  body: unknown,
  token: string,
  client: SoundCloudClient,
  config: SoundCloudRoutesConfig,
) {
  if (target.path === "/tracks" && !target.id) {
    if (!(body instanceof FormData)) return null;
    const title = body.get("track[title]");
    if (typeof title !== "string" || !title.trim() || !(body.get("track[asset_data]") instanceof Blob)) return null;
    // SDK 1.17's upload helper bypasses the configured fetch. Use its HTTP layer
    // with the original multipart fields and avoid replaying a large POST.
    return scFetch<SoundCloudTrack>({ method: "POST", path: "/tracks", token, body }, {
      getToken: () => token,
      setToken: () => {},
      fetchImpl: config.fetch,
      retry: { maxRetries: 0, retryBaseDelay: 0 },
    }, config.onRequest);
  }

  let artwork: Blob | undefined;
  if (body instanceof FormData) {
    const file = body.get("artwork_data");
    if (!(file instanceof Blob)) return null;
    artwork = file;
    try {
      body = JSON.parse(String(body.get("metadata")));
    } catch {
      return null;
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || "artwork_data" in body) return null;
  if ("tracks" in body && (!Array.isArray(body.tracks) ||
      !body.tracks.every(item => typeof item?.urn === "string"))) return null;
  const params = { ...body, artwork_data: artwork };
  if (target.id) {
    if (target.path === "/tracks") return client.tracks.update(target.id, params, { token });
    if (artwork) return null;
    return client.playlists.update(target.id, body, { token });
  }
  if (!("title" in body) || typeof body.title !== "string" || !body.title.trim()) return null;
  return client.playlists.create({ ...params, title: body.title }, { token });
}
