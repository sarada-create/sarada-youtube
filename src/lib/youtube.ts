// Client-safe YouTube helpers. Playback always goes through youtube-nocookie.com.

export type VideoItem = {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  publishedAt: string;
  /** Length in seconds; 0 for a live stream. */
  seconds: number;
};

export type SearchError = "missing_key" | "quota" | "failed";

export type SearchResult = {
  items: VideoItem[];
  error?: SearchError;
};

const ID_PATTERN = /^[\w-]{11}$/;

export function isVideoId(value: string): boolean {
  return ID_PATTERN.test(value);
}

/** Returns the video ID when the text is a YouTube link, otherwise null. */
export function extractVideoId(input: string): string | null {
  const text = input.trim();
  if (!/^https?:\/\//i.test(text)) return null;

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const first = parts[0];
    if (first === "watch") {
      candidate = url.searchParams.get("v");
    } else if (first === "embed" || first === "shorts" || first === "live" || first === "v") {
      candidate = parts[1] ?? null;
    }
  }

  return candidate && isVideoId(candidate) ? candidate : null;
}

export function embedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1`;
}

/** Videos this long or shorter count as Shorts and are left out of search results. */
export const SHORTS_MAX_SECONDS = 180;

/** Seconds in an ISO 8601 duration such as "PT1H2M3S"; 0 when it has no length (live streams). */
export function parseDuration(iso: string): number {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso);
  if (!match) return 0;
  const [, days, hours, minutes, seconds] = match;
  return (
    Number(days ?? 0) * 86400 +
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0)
  );
}

export function isShort(seconds: number): boolean {
  return seconds > 0 && seconds <= SHORTS_MAX_SECONDS;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = String(seconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
