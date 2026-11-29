import { describe, expect, it } from "vitest";
import manifestSource from "../../public/manifest.webmanifest?raw";

const manifest = JSON.parse(manifestSource) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};
const iconFiles = Object.keys(import.meta.glob("../../public/icons/*.png"));

describe("web app manifest", () => {
  it("has what a browser needs to offer installation", () => {
    expect(manifest.name).toBe("Samska Store");
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("lists 192 and 512 px icons and a maskable one, all present in public/icons", () => {
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(true);
    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      expect(iconFiles).toContain(`../../public${icon.src}`);
    }
  });
});
