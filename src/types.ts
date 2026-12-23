/** A SoundCloud track object containing metadata like title, duration, artwork, and stream URLs. */
export type {
  SoundCloudTrack,
  SoundCloudLiked,
  SoundCloudUploadEligibility,
  SoundCloudErrorBody,
  UploadTrackParams,
  UpdateTrackParams,
  CreatePlaylistParams,
  UpdatePlaylistParams,
  /** A SoundCloud user profile with username, avatar, follower counts, etc. */
  SoundCloudUser,
  /** A SoundCloud playlist containing track references and metadata. */
  SoundCloudPlaylist,
  /** A system playlist (track station, artist station) with its visible tracks. */
  SoundCloudSystemPlaylist,
  /** A comment on a SoundCloud track with body text, timestamp, and author info. */
  SoundCloudComment,
  /** Stream URLs for a SoundCloud track (HLS, progressive MP3, etc.). */
  SoundCloudStreams,
  /** Paginated response wrapper with `collection` array and `next_href` for cursor-based pagination. */
  SoundCloudPaginatedResponse,
  /** The authenticated user's profile (extends SoundCloudUser with quota/plan info). */
  SoundCloudMe,
  /** A linked web service connection (e.g. Twitter, Instagram) returned by `/me/connections`. */
  SoundCloudConnection,
  /** A user's linked web profile (e.g., Twitter, Instagram). */
  SoundCloudWebProfile,
  /** A single activity item from the user's activity feed. */
  SoundCloudActivity,
  /** Paginated activity feed response with `collection` and `next_href`. */
  SoundCloudActivitiesResponse,
} from "soundcloud-api-ts";

export type { SCRequestTelemetry } from "soundcloud-api-ts";
export { SoundCloudError } from "soundcloud-api-ts";

/**
 * Structured telemetry emitted after every Next.js API route is handled.
 */
export interface SCRouteTelemetry {
  /** The route path handled (e.g. "/tracks/123", "/search/tracks") */
  route: string;
  /** HTTP method */
  method: string;
  /** Total handler duration in milliseconds */
  durationMs: number;
  /** HTTP response status code */
  status: number;
  /** Error message if the route handler threw */
  error?: string;
}

/**
 * Configuration for initializing server-side SoundCloud API route handlers.
 *
 * @example
 * ```ts
 * import { createSoundCloudRoutes } from "soundcloud-api-ts-next/server";
 *
 * const sc = createSoundCloudRoutes({
 *   clientId: process.env.SC_CLIENT_ID!,
 *   clientSecret: process.env.SC_CLIENT_SECRET!,
 *   redirectUri: "http://localhost:3000/api/soundcloud/auth/callback",
 * });
 * ```
 *
 * @see {@link createSoundCloudRoutes} for usage
 */
export interface SoundCloudRoutesConfig {
  /** SoundCloud OAuth client ID from your app registration. */
  clientId: string;
  /** SoundCloud OAuth client secret from your app registration. */
  clientSecret: string;
  /** OAuth redirect URI — required if using authentication features (login/callback). */
  redirectUri?: string;
  /**
   * Custom token provider for public (non-auth) routes.
   * When set, this function is called instead of the default client-credentials flow.
   * Useful when your app stores OAuth tokens externally (e.g. Redis, database).
   *
   * @returns A valid SoundCloud access token string.
   *
   * @example
   * ```ts
   * const sc = createSoundCloudRoutes({
   *   clientId: process.env.SC_CLIENT_ID!,
   *   clientSecret: process.env.SC_CLIENT_SECRET!,
   *   getToken: async () => {
   *     const redis = await getRedisClient();
   *     return redis.get("sc:token");
   *   },
   * });
   * ```
   */
  getToken?: () => Promise<string>;
  /**
   * Called after every API route is handled with route-level telemetry.
   * Use for logging, metrics, or observability on the Next.js side.
   *
   * @example
   * ```ts
   * const sc = createSoundCloudRoutes({
   *   clientId: process.env.SC_CLIENT_ID!,
   *   clientSecret: process.env.SC_CLIENT_SECRET!,
   *   onRouteComplete: (t) => console.log(`[Route] ${t.method} ${t.route} ${t.status} ${t.durationMs}ms`),
   * });
   * ```
   */
  onRouteComplete?: (telemetry: import("./types.js").SCRouteTelemetry) => void;
  /**
   * Passed through to the underlying SoundCloud API calls for per-request telemetry.
   * Fires for each individual SoundCloud API request (including retries).
   *
   * @example
   * ```ts
   * const sc = createSoundCloudRoutes({
   *   clientId: process.env.SC_CLIENT_ID!,
   *   clientSecret: process.env.SC_CLIENT_SECRET!,
   *   onRequest: (t) => console.log(`[SC] ${t.method} ${t.path} ${t.status} ${t.durationMs}ms`),
   * });
   * ```
   */
  onRequest?: (telemetry: import("soundcloud-api-ts").SCRequestTelemetry) => void;
  /**
   * Custom `fetch` implementation forwarded to the underlying `SoundCloudClient`.
   * Useful for Workers/Bun/Deno portability or test injection.
   *
   * @default globalThis.fetch
   */
  fetch?: typeof globalThis.fetch;
  /**
   * Deduplicate concurrent identical GET requests on the underlying client
   * (concurrent callers share one promise and receive the same object reference).
   *
   * @default true
   */
  dedupe?: boolean;
  /**
   * Optional cache backend for GET responses on the underlying client.
   * Implement the `SoundCloudCache` interface to plug in any backend
   * (in-memory, Redis, etc.).
   */
  cache?: import("soundcloud-api-ts").SoundCloudCache;
  /**
   * Default TTL in milliseconds for cached GET responses (used with {@link cache}).
   *
   * @default 60000
   */
  cacheTtlMs?: number;
  /**
   * Called before each retry attempt on the underlying client with structured
   * retry info (attempt, delay, reason, status, url).
   */
  onRetry?: (info: import("soundcloud-api-ts").RetryInfo) => void;
  /**
   * Maximum number of retries on 429 (rate limit) and 5xx (server error) responses.
   *
   * @default 3
   */
  maxRetries?: number;
  /**
   * Base delay in milliseconds for exponential backoff between retries.
   *
   * @default 1000
   */
  retryBaseDelay?: number;
  /**
   * Selective route exposure. Use `allowlist` to only expose specific route prefixes,
   * or `denylist` to block specific ones. Unlisted routes return 403 when allowlist is set.
   *
   * @example
   * ```ts
   * routes: { allowlist: ["tracks", "search", "resolve"] }
   * routes: { denylist: ["me", "auth"] }
   * ```
   */
  routes?: {
    /** Only expose these route prefixes (e.g. `["tracks", "search"]`). */
    allowlist?: string[];
    /** Block these route prefixes (e.g. `["me", "likes"]`). */
    denylist?: string[];
  };
  /**
   * Set `Cache-Control` headers on GET responses, keyed by route prefix.
   * Use `"default"` as a fallback for unmatched prefixes.
   *
   * @example
   * ```ts
   * cacheHeaders: { tracks: "public, max-age=60", me: "no-store", default: "public, max-age=30" }
   * ```
   */
  cacheHeaders?: {
    [routePrefix: string]: string;
  };
  /**
   * CORS configuration. When set, `Access-Control-Allow-Origin` and
   * `Access-Control-Allow-Methods` headers are added to responses.
   *
   * @example
   * ```ts
   * cors: { origin: "https://myapp.com", methods: ["GET", "POST", "DELETE"] }
   * ```
   */
  cors?: {
    /** Allowed origin(s). Pass a string or array of strings. */
    origin?: string | string[];
    /** Allowed HTTP methods (default: inherited from your route exports). */
    methods?: string[];
  };
  /**
   * When `true`, POST/PUT/DELETE mutation routes (like, repost, follow) require a matching
   * `Origin` header. If `cors.origin` is also set, the Origin must match an allowed origin.
   * Helps prevent CSRF on action endpoints. Default: `false`.
   */
  csrfProtection?: boolean;
}

/**
 * Token response returned from SoundCloud OAuth token exchange.
 *
 * @see {@link useSCAuth} for client-side auth flow
 */
export interface SoundCloudToken {
  /** The bearer token for authenticated API requests. */
  access_token: string;
  /** Token used to obtain a new access token when the current one expires. */
  refresh_token: string;
  /** Token lifetime in seconds. */
  expires_in: number;
  /** Always "Bearer". */
  token_type: string;
  /** OAuth scope granted. */
  scope: string;
}

/**
 * Structured JSON error envelope returned by all route handlers.
 *
 * @see {@link createSoundCloudRoutes} for configuration
 */
export interface SCRouteError {
  errorCode?: string;
  resume_at?: string | null;
  /** Machine-readable error code (e.g. `"NOT_FOUND"`, `"UNAUTHORIZED"`, `"FORBIDDEN"`). */
  code: string;
  /** Human-readable error description. */
  message: string;
  /** HTTP status code (mirrors the response status). */
  status: number;
  /** Per-request UUID for distributed tracing. */
  requestId: string;
}

/**
 * Authentication state tracked by the SoundCloud provider context.
 *
 * @see {@link useSCAuth} for accessing auth state in components
 * @see {@link SoundCloudProvider} for setting up the auth context
 */
export interface AuthState {
  /** The authenticated user's profile, or `null` if not logged in. */
  user: import("soundcloud-api-ts").SoundCloudMe | null;
  /** Current OAuth access token, or `null`. */
  accessToken: string | null;
  /** Current OAuth refresh token, or `null`. */
  refreshToken: string | null;
  /** Whether the user is currently authenticated. */
  isAuthenticated: boolean;
  /** Timestamp (ms since epoch) when the access token expires, or `null`. */
  expiresAt: number | null;
}

/**
 * Standard return shape for data-fetching hooks.
 *
 * @typeParam T - The type of data returned on success.
 *
 * @example
 * ```ts
 * const { data, loading, error }: HookResult<SoundCloudTrack> = useTrack(123);
 * ```
 *
 * @see {@link InfiniteResult} for paginated hooks
 * @see {@link MutationResult} for action hooks
 */
export interface HookResult<T> {
  /** Fetched data, or `null` while loading or on error. */
  data: T | null;
  /** `true` while the request is in flight. */
  loading: boolean;
  /** The error thrown during fetch, or `null` on success. */
  error: Error | null;
}

/**
 * Return shape for mutation/action hooks (follow, like, repost).
 *
 * @typeParam TArgs - Tuple type of arguments passed to `execute`.
 *
 * @example
 * ```ts
 * const { execute, loading, error }: MutationResult<[number]> = useSomeMutation();
 * await execute(12345);
 * ```
 *
 * @see {@link useFollow} — follow/unfollow a user
 * @see {@link useLike} — like/unlike a track
 * @see {@link useRepost} — repost/unrepost a track
 */
export interface MutationResult<TArgs extends any[] = []> {
  /** Call this to perform the mutation. */
  execute: (...args: TArgs) => Promise<void>;
  /** `true` while the mutation is in flight. */
  loading: boolean;
  /** The error from the last mutation attempt, or `null`. */
  error: Error | null;
}

/**
 * Return shape for infinite/paginated hooks with cursor-based loading.
 *
 * @typeParam T - The type of each item in the collection.
 *
 * @example
 * ```ts
 * const { data, loadMore, hasMore } = useInfiniteTrackSearch("lofi");
 * // data is T[] accumulated across pages
 * if (hasMore) loadMore();
 * ```
 *
 * @see {@link HookResult} for single-page hooks
 * @see {@link useInfinite} for the base infinite hook
 */
export interface InfiniteResult<T> {
  /** Accumulated items across all fetched pages. */
  data: T[];
  /** `true` while any page is being fetched. */
  loading: boolean;
  /** The last fetch error, if any. */
  error: Error | null;
  /** `true` if a next page is available. */
  hasMore: boolean;
  /** Fetch the next page. No-op if loading or no more pages. */
  loadMore: () => void;
  /** Clear all data and refetch from the first page. */
  reset: () => void;
}

/**
 * Return shape for the {@link usePlayer} hook — controls audio playback of a SoundCloud track.
 *
 * @example
 * ```ts
 * const player = usePlayer(trackId);
 * player.toggle(); // play or pause
 * player.seek(30); // jump to 30 seconds
 * ```
 *
 * @see {@link usePlayer}
 */
export interface PlayerState {
  /** Whether audio is currently playing. */
  playing: boolean;
  /** Current playback position in seconds. */
  progress: number;
  /** Total track duration in seconds. */
  duration: number;
  /** Start playback. */
  play: () => void;
  /** Pause playback. */
  pause: () => void;
  /** Toggle between play and pause. */
  toggle: () => void;
  /** Seek to a specific time in seconds. */
  seek: (time: number) => void;
}
