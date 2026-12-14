"use client";

import { useEffect, useState } from "react";
import { usePhotoUrl } from "@/lib/photos";
import { CameraIcon } from "./icons";

/** Tap to take or choose a photo. Shows the current photo, or a preview of the new one. */
export default function PhotoBox({ path, onFile }: { path?: string | null; onFile: (f: File | null) => void }) {
  const current = usePhotoUrl(path);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (!file) return setPreview(null);
    const u = URL.createObjectURL(file);
    setPreview(u);
    setBroken(false);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const src = preview ?? current;
  return (
    <label className="photo">
      {file && broken ? (
        <span>Photo selected: {file.name}</span>
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={file ? "New photo" : "Current photo"} onError={() => file && setBroken(true)} />
      ) : (
        <span>
          <span className="ic"><CameraIcon /></span>
          Take or Choose Photo
        </span>
      )}
      <input
        type="file"
        accept="image/*,.heic,.heif"
        aria-label="Photo"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          setFile(f);
          onFile(f);
        }}
      />
    </label>
  );
}
