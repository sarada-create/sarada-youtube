import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { isShort, parseDuration, type SearchResult, type VideoItem } from "./youtube";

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

const detailsSchema = z.object({
  items: z
    .array(z.object({ id: z.string(), contentDetails: z.object({ duration: z.string() }) }))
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
      maxResults: "50",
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

    // Search results carry no length, so look the lengths up to leave Shorts out.
    const ids = parsed.data.items.flatMap((item) => (item.id.videoId ? [item.id.videoId] : []));
    const lengths = new Map<string, number>();
    if (ids.length > 0) {
      const detailParams = new URLSearchParams({ part: "contentDetails", id: ids.join(","), key });
      try {
        const detailResponse = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?${detailParams.toString()}`,
        );
        const details = detailsSchema.safeParse(await detailResponse.json());
        if (!detailResponse.ok || !details.success) {
          console.error("YouTube video details failed", detailResponse.status);
          return { items: [], error: "failed" };
        }
        for (const detail of details.data.items) {
          lengths.set(detail.id, parseDuration(detail.contentDetails.duration));
        }
      } catch (error) {
        console.error("YouTube video details request failed", error);
        return { items: [], error: "failed" };
      }
    }

    const items: VideoItem[] = [];
    for (const item of parsed.data.items) {
      const id = item.id.videoId;
      if (!id) continue;
      const seconds = lengths.get(id);
      if (seconds === undefined || isShort(seconds)) continue;
      const thumbs = item.snippet.thumbnails;
      const thumbnail =
        thumbs["medium"]?.url ?? thumbs["high"]?.url ?? thumbs["default"]?.url ?? "";
      items.push({
        id,
        title: decodeEntities(item.snippet.title),
        channel: decodeEntities(item.snippet.channelTitle),
        thumbnail,
        publishedAt: item.snippet.publishedAt,
        seconds,
      });
    }
    return { items };
  });
