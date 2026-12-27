import { afterEach, expect, it, vi } from "vitest";
import { shrinkPhoto } from "@/lib/shrinkPhoto";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("sends a small photo as it is", async () => {
  const photo = new Blob(["small"], { type: "image/png" });
  expect(await shrinkPhoto(photo)).toBe(photo);
});

it("makes a phone's photo smaller and keeps its shape", async () => {
  const draw = vi.fn();
  vi.stubGlobal("createImageBitmap", async () => ({ width: 4000, height: 3000, close: () => {} }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillRect: vi.fn(), drawImage: draw } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done, type) => done(new Blob(["x"], { type })));
  const small = await shrinkPhoto(new Blob([new Uint8Array(1_500_001)], { type: "image/png" }));
  expect(small.type).toBe("image/jpeg");
  expect(draw).toHaveBeenCalledWith(expect.anything(), 0, 0, 2000, 1500);
});
