import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  useCreatePlaylist, useUpdatePlaylist, useUpdateTrack, useUploadTrack,
  useMeLikesPlaylists, useMeLikes, useUserLikesPlaylists, useMe,
} from "../../index.js";

const context = vi.hoisted(() => ({ apiPrefix: "/api/sc", accessToken: "tok", isAuthenticated: true }));
vi.mock("../../client/provider.js", () => ({ useSoundCloudContext: () => context }));
afterEach(() => { vi.unstubAllGlobals(); context.accessToken = "tok"; });

it("reads eligibility and timestamps from paginated and plain likes", async () => {
  const fetch = vi.fn(async (url: string) => Response.json(url.endsWith("/me")
    ? { upload_eligibility: { upload_allowed: false } }
    : url.includes("/users/") ? [{ id: 1 }] : { collection: [{ liked_at: "today" }] }));
  vi.stubGlobal("fetch", fetch);
  const { result } = renderHook(() => ({
    profile: useMe(), tracks: useMeLikes(), playlists: useMeLikesPlaylists(),
    other: useUserLikesPlaylists(2), skipped: useUserLikesPlaylists(undefined),
  }));
  await waitFor(() => expect(result.current.tracks.data?.[0].liked_at).toBe("today"));
  expect(result.current.profile.data?.upload_eligibility?.upload_allowed).toBe(false);
  expect(result.current.playlists.data?.[0].liked_at).toBe("today");
  expect(result.current.other.data?.[0].id).toBe(1);
  expect(result.current.skipped.data).toBeNull();
});

it("sends authenticated writes with files and JSON", async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ id: 1 }));
  vi.stubGlobal("fetch", fetch);
  const { result } = renderHook(() => ({
    audio: useUploadTrack(), edit: useUpdateTrack(), create: useCreatePlaylist(), update: useUpdatePlaylist(),
  }));
  const artwork_data = new Blob(["cover"]);
  await act(async () => {
    const track = await result.current.audio.uploadTrack({
      title: "mix", asset_data: new Uint8Array([1]), artwork_data,
      filename: "mix.wav", reveal_stats: false, reveal_comments: undefined,
    });
    expect(track.id).toBe(1);
    await result.current.audio.uploadTrack({ title: "test", asset_data: new File(["song"], "song.mp3") });
    await result.current.audio.uploadTrack({ title: "test", asset_data: new Blob(["song"]) });
    await result.current.edit.updateTrack(1, { reveal_comments: false });
    await result.current.create.createPlaylist({ title: "mix", artwork_data });
    await result.current.update.updatePlaylist(2, { permalink_url: "https://soundcloud.com/a/sets/mix" });
  });
  const calls = fetch.mock.calls;
  expect(calls.map(([path, init]) => [path, init.method])).toEqual([
    ["/api/sc/tracks", "POST"], ["/api/sc/tracks", "POST"], ["/api/sc/tracks", "POST"],
    ["/api/sc/tracks/1", "PUT"], ["/api/sc/playlists", "POST"], ["/api/sc/playlists/2", "PUT"],
  ]);
  const form = calls[0][1].body as FormData;
  expect(form.get("track[reveal_stats]")).toBe("false");
  expect(form.has("track[reveal_comments]")).toBe(false);
  expect((form.get("track[asset_data]") as File).name).toBe("mix.wav");
  expect(new Headers(calls[0][1].headers).get("authorization")).toBe("Bearer tok");
  expect(calls[3][1].body).toBe('{"reveal_comments":false}');
  expect((calls[4][1].body as FormData).get("metadata")).toBe('{"title":"mix"}');
  expect(result.current.audio.loading).toBe(false);
});

it("surfaces uploader limits, non-JSON errors and missing authentication", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({
    errorCode: "track_creation_limit_reached", resume_at: "tomorrow",
  }, { status: 429 })).mockResolvedValueOnce(new Response("Too large", { status: 413 }));
  vi.stubGlobal("fetch", fetch);
  const { result, rerender } = renderHook(() => useUploadTrack());
  const upload = () => result.current.uploadTrack({ title: "test", asset_data: new Blob() });
  await act(async () => { await expect(upload()).rejects.toMatchObject({ status: 429, body: { resume_at: "tomorrow" } }); });
  expect(result.current.error).toMatchObject({ errorCode: "track_creation_limit_reached" });
  await act(async () => { await expect(upload()).rejects.toMatchObject({ status: 413 }); });
  context.accessToken = "";
  rerender();
  await act(async () => { await expect(upload()).rejects.toThrow("Not authenticated"); });
  expect(fetch).toHaveBeenCalledTimes(2);
});
