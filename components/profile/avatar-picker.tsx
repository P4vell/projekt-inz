"use client";

import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

const targetSize = 256;

async function resizeImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.max(targetSize / bitmap.width, targetSize / bitmap.height);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(bitmap, (targetSize - width) / 2, (targetSize - height) / 2, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.86),
  );
  if (!blob) throw new Error("Encoding failed");
  return new File([blob], "avatar.jpg", { type: "image/jpeg" });
}

export function AvatarPicker({
  name,
  currentUrl,
  error,
  label = "Dodaj zdjęcie",
  removable = false,
}: {
  name: string;
  currentUrl: string | null;
  error?: string;
  label?: string;
  removable?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [localError, setLocalError] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setLocalError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setLocalError("Wybierz plik graficzny (JPG, PNG lub WebP).");
      event.target.value = "";
      return;
    }
    try {
      const resized = await resizeImage(file);
      const transfer = new DataTransfer();
      transfer.items.add(resized);
      event.target.files = transfer.files;
      setPreview(URL.createObjectURL(resized));
      setRemoved(false);
    } catch {
      setLocalError("Nie udało się przetworzyć zdjęcia. Spróbuj innego pliku.");
      event.target.value = "";
    }
  }

  const message = localError ?? error;
  return (
    <div className="mb-6 flex items-center gap-4">
      <Avatar name={name || "?"} src={preview} size="l" ring />
      <div className="grid gap-1">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="s" onClick={() => inputRef.current?.click()}>
            {preview ? "Zmień zdjęcie" : label}
          </Button>
          {removable && preview && (
            <Button
              variant="ghost"
              size="s"
              onClick={() => {
                if (inputRef.current) inputRef.current.value = "";
                setPreview(null);
                setRemoved(true);
              }}
            >
              Usuń zdjęcie
            </Button>
          )}
        </div>
        {removed && <input type="hidden" name="removeAvatar" value="1" />}
        <input
          ref={inputRef}
          type="file"
          name="avatar"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label="Zdjęcie profilowe"
          onChange={onChange}
        />
        <span className="text-2xs text-text-muted">JPG, PNG lub WebP. Przytniemy do kwadratu.</span>
        {message && (
          <span role="alert" className="text-2xs text-error">
            {message}
          </span>
        )}
      </div>
    </div>
  );
}
