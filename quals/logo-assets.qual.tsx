import React from "react";
import { create } from "react-test-renderer";
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { BrandLogo } from "../src/frontend/components/BrandLogo.tsx";

test("active branding uses the exact owner-provided PNG without distortion", () => {
  const original = readFileSync("src/frontend/assets/branding/jeqqi-logo.png");
  expect(createHash("sha256").update(original).digest("hex")).toBe("64a42456bc737b605f0551ab2be9ba5378252764e4b87d718da2311856d6de52");
  expect([original.readUInt32BE(16), original.readUInt32BE(20)]).toEqual([1254, 1254]);
  const renderer = create(<BrandLogo />);
  const image = renderer.root.findByType("img");
  expect(image.props.src).toContain("jeqqi-logo.png");
  expect([image.props.width, image.props.height]).toEqual(["40", "40"]);
  expect(readFileSync("src/frontend/components/branding.css", "utf8")).toContain("object-fit: contain");
  renderer.unmount();
});

test("all active desktop icons are wired to permanent assets with the required resolutions", () => {
  const config = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
  expect(config.bundle.icon).toEqual(["icons/32x32.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.icns", "icons/icon.ico"]);
  for (const [name, size] of [["32x32.png", 32], ["128x128.png", 128], ["128x128@2x.png", 256]] as const) {
    const png = readFileSync("src-tauri/icons/" + name);
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
  }
  const ico = readFileSync("src-tauri/icons/icon.ico");
  expect(ico.readUInt16LE(2)).toBe(1);
  const dimensions = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => ico[6 + index * 16] || 256);
  expect(dimensions).toEqual(expect.arrayContaining([16, 32, 48, 256]));
  expect(readFileSync("src-tauri/icons/icon.icns").subarray(0, 4).toString()).toBe("icns");
  const dev = JSON.parse(readFileSync("src-tauri/tauri.dev.conf.json", "utf8"));
  expect(dev.identifier).toBe("com.jeqqi.desktop.dev");
  expect(dev.productName).toBe("J.E.Q.Q.I. Dev");
  expect(dev.bundle.icon).toBeUndefined();
});
