// Client-safe YouTube helpers. Playback always goes through youtube-nocookie.com.

export type VideoItem = {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  publishedAt: string;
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
