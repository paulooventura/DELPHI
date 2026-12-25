import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPhoto, photoAt } from "./earthPhotos";

afterEach(() => vi.unstubAllGlobals());
const reply = (size: number, status = 200, type = "image/jpeg") => vi.stubGlobal("fetch", vi.fn(async () => new Response(status === 204 ? null : new Uint8Array(size), { status, headers: { "content-type": type } })));

describe("ground photographs", () => {
  it("picks the sharpest open source for a place", () => {
    expect(photoAt(-86.75, 36.14, 18).id).toBe("tn");
    expect(photoAt(-118.2, 34, 18).id).toBe("naip");
    expect(photoAt(4.9, 52.4, 18).id).toBe("nl");
    expect(photoAt(8.5, 47.4, 18).id).toBe("ch");
    expect(photoAt(-46.6, -23.5, 18).id).toBe("world");
  });
  it("turns empty and missing pictures clear, and lets a busy server be asked again", async () => {
    const nl = { url: "photo://service.pdok.nl/x/1/2/3.jpeg" };
    reply(1651);
    expect((await loadPhoto(nl, new AbortController())).data.byteLength).toBeLessThan(100);
    reply(20_000);
    expect((await loadPhoto(nl, new AbortController())).data.byteLength).toBe(20_000);
    reply(200, 404, "text/xml");
    expect((await loadPhoto(nl, new AbortController())).data.byteLength).toBeLessThan(100);
    reply(10, 503);
    await expect(loadPhoto(nl, new AbortController())).rejects.toThrow();
  });
});
