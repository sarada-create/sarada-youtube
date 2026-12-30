import { describe, expect, it } from "vitest";

import { embedUrl, extractVideoId } from "@/lib/youtube";

describe("YouTube playback", () => {
  it("plays through youtube-nocookie.com", () => {
    const url = new URL(embedUrl("dQw4w9WgXcQ"));
    expect(url.hostname).toBe("www.youtube-nocookie.com");
    expect(url.pathname).toBe("/embed/dQw4w9WgXcQ");
  });

  it("reads the video ID from pasted YouTube links", () => {
    expect(extractVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toBe("dQw4w9WgXcQ");
    expect(extractVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("treats ordinary words as a search, not a link", () => {
    expect(extractVideoId("猫 かわいい")).toBeNull();
    expect(extractVideoId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});
