import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { SearchResult, VideoItem } from "./youtube";

const responseSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.object({ videoId: z.string().optional() }),
        snippet: z.object({
          title: z.string(),
          channelTitle: z.string(),
          publishedAt: z.string(),
          thumbnails: z.record(z.string(), z.object({ url: z.string() })),
        }),
      }),
    )
    .default([]),
});

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&amp;|&lt;|&gt;|&quot;|&#39;/g, (match) => ENTITIES[match] ?? match);
}

export const searchVideos = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().trim().min(1).max(200) }).parse(d))
  .handler(async ({ data }): Promise<SearchResult> => {
    const key = process.env["YOUTUBE_API_KEY"];
    if (!key) return { items: [], error: "missing_key" };

    const params = new URLSearchParams({
      part: "snippet",
      type: "video",
      videoEmbeddable: "true",
      maxResults: "24",
      q: data.q,
      key,
    });

    let response: Response;
    try {
      response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
    } catch (error) {
      console.error("YouTube search request failed", error);
      return { items: [], error: "failed" };
    }

    if (!response.ok) {
      console.error("YouTube search returned", response.status, await response.text());
      return { items: [], error: response.status === 403 ? "quota" : "failed" };
    }

    const parsed = responseSchema.safeParse(await response.json());
    if (!parsed.success) {
      console.error("Unexpected YouTube search response", parsed.error);
      return { items: [], error: "failed" };
    }

    const items: VideoItem[] = [];
    for (const item of parsed.data.items) {
      const id = item.id.videoId;
      if (!id) continue;
      const thumbs = item.snippet.thumbnails;
      const thumbnail =
        thumbs["medium"]?.url ?? thumbs["high"]?.url ?? thumbs["default"]?.url ?? "";
      items.push({
        id,
        title: decodeEntities(item.snippet.title),
        channel: decodeEntities(item.snippet.channelTitle),
        thumbnail,
        publishedAt: item.snippet.publishedAt,
      });
    }
    return { items };
  });
