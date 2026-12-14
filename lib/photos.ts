"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "./supabase/client";

export const BUCKET = "meal-photos";
const MAX = 1280;
const QUALITY = 0.82;

function draw(src: CanvasImageSource & { width: number; height: number }): Promise<Blob> {
  const s = Math.min(1, MAX / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * s);
  c.height = Math.round(src.height * s);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", QUALITY));
}

async function decode(file: Blob): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const out = await draw(bmp);
    bmp.close();
    return out;
  } catch {}
  try {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    const out = await draw(img);
    URL.revokeObjectURL(url);
    return out;
  } catch {}
  return null;
}

const isHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);

/** Resize any photo to a ≤1280px JPEG. Falls back to heic2any when the browser can't decode HEIC. */
export async function compressPhoto(file: File): Promise<Blob> {
  const direct = await decode(file);
  if (direct) return direct;
  if (isHeic(file)) {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: QUALITY });
    const jpeg = Array.isArray(converted) ? converted[0] : converted;
    return (await decode(jpeg)) ?? jpeg;
  }
  throw new Error("This photo format can’t be read here. Try a JPEG or PNG.");
}

/** Upload to meal-photos/{userId}/{uuid}.jpg and return the storage path. */
export async function uploadPhoto(userId: string, file: File): Promise<string> {
  const blob = await compressPhoto(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabaseBrowser().storage.from(BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error("The photo didn’t upload. Check your connection and try again.");
  return path;
}

export async function deletePhoto(path: string | null | undefined) {
  if (!path) return;
  await supabaseBrowser().storage.from(BUCKET).remove([path]);
}

// Signed URLs, cached for most of their lifetime so lists don't refetch.
const TTL = 60 * 60;
const cache = new Map<string, { url: string; exp: number }>();
const inflight = new Map<string, Promise<string | null>>();

async function signedUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.exp > Date.now()) return hit.url;
  if (!inflight.has(path)) {
    inflight.set(
      path,
      supabaseBrowser()
        .storage.from(BUCKET)
        .createSignedUrl(path, TTL)
        .then(({ data }) => {
          inflight.delete(path);
          if (!data?.signedUrl) return null;
          cache.set(path, { url: data.signedUrl, exp: Date.now() + (TTL - 300) * 1000 });
          return data.signedUrl;
        }),
    );
  }
  return inflight.get(path)!;
}

export function usePhotoUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (path ? (cache.get(path)?.url ?? null) : null));
  useEffect(() => {
    let live = true;
    if (!path) {
      setUrl(null);
      return;
    }
    signedUrl(path).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [path]);
  return url;
}
