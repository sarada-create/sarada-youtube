import { describe, expect, it } from "vitest";

import { embedUrl, extractVideoId, isShort, parseDuration } from "@/lib/youtube";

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

describe("Shorts", () => {
  it("are left out of search results", () => {
    expect(isShort(parseDuration("PT45S"))).toBe(true);
    expect(isShort(parseDuration("PT3M"))).toBe(true);
  });

  it("does not hide normal videos or live streams", () => {
    expect(isShort(parseDuration("PT3M1S"))).toBe(false);
    expect(isShort(parseDuration("PT1H2M3S"))).toBe(false);
    expect(isShort(parseDuration("P0D"))).toBe(false);
  });
});
