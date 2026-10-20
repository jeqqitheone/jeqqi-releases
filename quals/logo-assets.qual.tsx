import React from "react";
import { create } from "react-test-renderer";
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { BrandLogo } from "../src/frontend/components/BrandLogo.tsx";

test("active branding uses the exact owner-provided PNG without distortion", () => {
  const original = readFileSync("src/frontend/assets/branding/jeqqi-logo.png");
  expect(createHash("sha256").update(original).digest("hex")).toBe("3906a68693a0a754d0d14edbfa9188d70d15bbccb01d3de8224b4c5a4a7fe6de");
  expect([original.readUInt32BE(16), original.readUInt32BE(20)]).toEqual([1254, 1254]);
  const renderer = create(<BrandLogo />);
  const image = renderer.root.findByType("img");
  expect(image.props.src).toContain("jeqqi-logo.png");
  expect([image.props.width, image.props.height]).toEqual(["40", "40"]);
  expect(readFileSync("src/frontend/components/branding.css", "utf8")).toContain("object-fit: contain");
  renderer.unmount();
});

function rgba(png: Buffer) {
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  expect([...png.subarray(24, 29)]).toEqual([8, 6, 0, 0, 0]);
  const chunks: Buffer[] = [];
  for (let offset = 8; offset < png.length; offset += png.readUInt32BE(offset) + 12) {
    png.toString("ascii", offset + 4, offset + 8) === "IDAT" && chunks.push(png.subarray(offset + 8, offset + 8 + png.readUInt32BE(offset)));
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * 4, pixels = Buffer.alloc(stride * height);
  expect(raw.length).toBe((stride + 1) * height);
  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
    return da <= db && da <= dc ? a : db <= dc ? b : c;
  };
  const predictors = [() => 0, (a: number) => a, (_a: number, b: number) => b, (a: number, b: number) => (a + b) >>> 1, paeth];
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    expect(filter).toBeLessThanOrEqual(4);
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, a = x >= 4 ? pixels[i - 4] : 0, b = y > 0 ? pixels[i - stride] : 0, c = x >= 4 && y > 0 ? pixels[i - stride - 4] : 0;
      pixels[i] = (raw[y * (stride + 1) + 1 + x] + predictors[filter](a, b, c)) & 255;
    }
  }
  return {width, height, pixels, pixel: (x: number, y: number) => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)]};
}

test("transparent source and current PNG/Windows icons preserve the white face without an exterior tile", () => {
  const ico = readFileSync("src-tauri/icons/icon.ico");
  const index = Array.from({length: ico.readUInt16LE(4)}, (_, i) => i).find(i => ico[6 + i * 16] === 0)!;
  expect(index).toBeDefined();
  const offset = ico.readUInt32LE(6 + index * 16 + 12), size = ico.readUInt32LE(6 + index * 16 + 8);
  const images = [readFileSync("src/frontend/assets/branding/jeqqi-logo.png"), ...["32x32.png", "128x128.png", "128x128@2x.png"].map(name => readFileSync("src-tauri/icons/" + name)), ico.subarray(offset, offset + size)];
  for (const data of images) {
    const image = rgba(data), edge = image.width - 1;
    expect([image.pixel(0, 0)[3], image.pixel(edge, 0)[3], image.pixel(0, edge)[3], image.pixel(edge, edge)[3]]).toEqual([0, 0, 0, 0]);
    const face = image.pixel(Math.floor(image.width * 450 / 1254), Math.floor(image.height * 500 / 1254));
    expect(face[3]).toBe(255);
    expect(Math.min(...face.slice(0, 3))).toBeGreaterThan(245);
  }
  const source = rgba(images[0]), count = source.width * source.height;
  const exterior = new Uint8Array(count), queue = new Uint32Array(count);
  let head = 0, tail = 0, transparentHoles = 0;
  const visit = (i: number) => exterior[i] === 0 && source.pixels[i * 4 + 3] === 0 && (exterior[i] = 1, queue[tail++] = i);
  visit(0);
  while (head < tail) {
    const i = queue[head++], x = i % source.width;
    x > 0 && visit(i - 1); x + 1 < source.width && visit(i + 1);
    i >= source.width && visit(i - source.width); i + source.width < count && visit(i + source.width);
  }
  for (let i = 0; i < count; i++) transparentHoles += Number(source.pixels[i * 4 + 3] === 0 && exterior[i] === 0);
  expect(transparentHoles).toBe(0);
  const css = readFileSync("src/frontend/components/branding.css", "utf8");
  expect(css).not.toMatch(/background(?:-color)?\s*:/);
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

test("derived Windows frames fill a normal icon canvas while retaining transparent corners", () => {
  const ico = readFileSync("src-tauri/icons/icon.ico");
  const frames = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
    const entry = 6 + index * 16, offset = ico.readUInt32LE(entry + 12), size = ico.readUInt32LE(entry + 8);
    return rgba(ico.subarray(offset, offset + size));
  });
  expect(frames.map(frame => frame.width)).toEqual([16, 24, 32, 48, 64, 256]);
  const images = [...frames, rgba(readFileSync("src-tauri/icons/128x128.png"))];
  for (const image of images) {
    const visible: number[] = [];
    for (let x = 0; x < image.width; x++) {
      const occupied = Array.from({ length: image.height }, (_, y) => image.pixel(x, y)[3]).some(alpha => alpha >= 128);
      occupied && visible.push(x);
    }
    expect((visible.at(-1)! - visible[0] + 1) / image.width).toBeGreaterThanOrEqual(.9);
    expect(Math.abs((visible[0] + visible.at(-1)!) / 2 - (image.width - 1) / 2)).toBeLessThanOrEqual(.5);
    expect(image.pixel(0, 0)[3]).toBe(0);
    expect(image.pixel(image.width - 1, image.height - 1)[3]).toBe(0);
  }
});
