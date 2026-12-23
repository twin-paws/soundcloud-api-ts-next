// @vitest-environment node
import { expect, it, vi } from "vitest";
import * as sdk from "soundcloud-api-ts";
import { createSoundCloudRoutes } from "../server/routes.js";

vi.mock("soundcloud-api-ts", async importOriginal => {
  const real = await importOriginal<typeof sdk>();
  return { ...real, scFetch: vi.fn(real.scFetch) };
});

const base = "https://app.example/api/soundcloud";
const headers = { authorization: "Bearer user", origin: "https://app.example" };
const config = { clientId: "id", clientSecret: "secret", getToken: async () => "public",
  csrfProtection: true, cors: { origin: headers.origin }, maxRetries: 0 };
function audio() {
  const form = new FormData();
  form.append("track[asset_data]", new Blob(["data"]), "test.mp3");
  form.append("track[title]", "Song");
  form.append("track[reveal_stats]", "false");
  return form;
}
function artwork(metadata: string) {
  const form = new FormData();
  form.append("metadata", metadata);
  form.append("artwork_data", new Blob(["image"]), "cover.jpg");
  return form;
}

it("checks authorization, CSRF and request bodies before calling SoundCloud", async () => {
  const fetch = vi.fn();
  const handle = createSoundCloudRoutes({ ...config, fetch }).handler();
  for (const [method, path] of [["POST", "/tracks"], ["PUT", "/tracks/1"], ["POST", "/playlists"], ["PUT", "/playlists/2"]]) {
    expect((await handle(new Request(base + path, { method }))).status).toBe(403);
    expect((await handle(new Request(base + path, { method, headers: { origin: headers.origin } }))).status).toBe(401);
  }
  const form = new FormData();
  form.append("track[title]", "test");
  for (const body of ["{}", new FormData(), form]) {
    expect((await handle(new Request(base + "/tracks", { method: "POST", headers, body }))).status).toBe(400);
  }
  for (const body of ['{"tracks":1}', '{"tracks":[null]}', new FormData(), artwork("bad"), "null", "42", "[]", '{"artwork_data":1}', "{}", '{"title":1}', '{"title":" "}']) {
    expect((await handle(new Request(base + "/playlists", { method: "POST", headers, body }))).status).toBe(400);
  }
  expect((await handle(new Request(base + "/playlists/1", { method: "PUT", headers, body: artwork("{}") }))).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});

it("sends user credentials, ordered playlist tracks and quiet mode fields to the SDK", async () => {
  const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json({ id: 1 }));
  const handle = createSoundCloudRoutes({ ...config, fetch }).handler();
  const send = (path: string, method: string, body: BodyInit) => handle(new Request(base + path, { headers, method, body }));
  const upload = vi.mocked(sdk.scFetch);
  await send("/tracks", "POST", audio());
  const context = upload.mock.calls[0][1]!;
  // Upload requests use a fixed user token and cannot mutate the shared client.
  context.setToken("other");
  expect(context.getToken()).toBe("user");
  await send("/tracks/1", "PUT", artwork('{"reveal_comments":false,"metadata_artist":"DJ"}'));
  await send("/playlists", "POST", artwork('{"title":"mix","tracks":[{"urn":"a"},{"urn":"b"}]}'));
  await send("/playlists/2", "PUT", '{"permalink_url":"https://soundcloud.com/dj/sets/mix"}');
  await send("/playlists", "POST", '{"title":"mix"}');
  const bodies = fetch.mock.calls.map(([, init]) => {
    expect(new Headers(init?.headers).get("authorization")).toContain("user");
    return init?.body;
  });
  expect((bodies[0] as FormData).get("track[reveal_stats]")).toBe("false");
  expect((bodies[1] as FormData).get("track[reveal_comments]")).toBe("false");
  expect((bodies[2] as FormData).get("playlist[tracks][][urn]")).toBe("a,b");
  expect(JSON.parse(bodies[3] as string).playlist.permalink_url).toContain("/sets/mix");
  expect(JSON.parse(bodies[4] as string)).toEqual({ playlist: { title: "mix" } });
});

it("returns liked playlists with optional timestamps", async () => {
  const page = { collection: [{ liked_at: "today" }] };
  const routes = createSoundCloudRoutes({ ...config, fetch: async () => Response.json(page) });
  const handle = routes.handler();
  expect((await handle(new Request(base + "/me/likes/playlists"))).status).toBe(401);
  for (const path of ["/me/likes/playlists", "/users/1/likes/playlists"]) {
    expect(await (await handle(new Request(base + path, { headers }))).json()).toEqual(page);
  }
  expect(await routes.getUserLikesPlaylists(1)).toEqual(page);
});

it("preserves upload limit details in App and Pages Router without retrying uploads", async () => {
  const fetch = vi.fn(async () => Response.json({ error_code: "track_creation_limit_reached", resume_at: null }, { status: 429 }));
  const routes = createSoundCloudRoutes({ ...config, fetch });
  const request = () => new Request(base + "/tracks", { method: "POST", headers, body: audio() });
  const expected = { status: 429, errorCode: "track_creation_limit_reached", resume_at: null };
  expect(await (await routes.handler()(request())).json()).toMatchObject(expected);
  const raw = request();
  const req = Object.assign(raw.body!, {
    method: "POST", headers: Object.fromEntries(raw.headers), url: "/api/soundcloud/tracks", query: { route: ["tracks"] },
  });
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await routes.pagesHandler()(req, res);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining(expected));
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("allows pre-parsed JSON and rejects absent bodies in Pages Router", async () => {
  const pages = createSoundCloudRoutes({ ...config, fetch: async () => Response.json({ id: 1 }) }).pagesHandler();
  const req = { method: "POST", headers, url: "/api/soundcloud/playlists", query: { route: ["playlists"] } };
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await pages(req, res);
  expect(res.status).toHaveBeenCalledWith(400);
  await pages({ ...req, body: { title: "mix" } }, res);
  expect(res.json).toHaveBeenCalledWith({ id: 1 });
});
