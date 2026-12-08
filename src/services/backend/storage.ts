import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";

export type StorageOperation<T> = { data: T; error: null } | { data: null; error: BackendError };

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_DOCUMENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export type UploadBucket = "noor-public-content" | "noor-private-content" | "noor-user-content";

export function validateMediaFile(file: File, bucket: UploadBucket): BackendError | null {
  const allowed = bucket === "noor-public-content" ? ALLOWED_IMAGE_TYPES : ALLOWED_DOCUMENT_TYPES;
  if (!allowed.has(file.type)) {
    return {
      code: "invalid_file_type",
      message: "This file type is not allowed.",
    };
  }
  if (file.size < 1) {
    return {
      code: "empty_file",
      message: "The selected file is empty.",
    };
  }
  const maxSize = bucket === "noor-private-content" ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxSize) {
    return {
      code: "file_too_large",
      message: "The selected file exceeds the size limit.",
    };
  }
  if (!file.name || file.name.length > 180) {
    return {
      code: "invalid_file_name",
      message: "The file name is invalid.",
    };
  }
  return null;
}

export function safeStorageFileName(fileName: string): string {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const stem = fileName
    .replace(/\.[^.]+$/, "")
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return `${stem || "asset"}-${crypto.randomUUID().slice(0, 8)}${extension ? `.${extension}` : ""}`;
}

export async function optimizeImage(file: File): Promise<File> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.type === "image/webp") return file;
  const bitmap = await createImageBitmap(file);
  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.82),
  );
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, ".webp"), {
    type: "image/webp",
  });
}

export async function uploadPrivateMedia(
  bucket: string,
  path: string,
  file: File,
): Promise<StorageOperation<{ path: string }>> {
  try {
    const client = requireSupabase();
    const result = await client.storage.from(bucket).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: { path: result.data.path }, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function getSignedMediaUrl(
  bucket: string,
  path: string,
  expiresInSeconds = 3600,
): Promise<StorageOperation<{ signedUrl: string }>> {
  try {
    const result = await requireSupabase()
      .storage.from(bucket)
      .createSignedUrl(path, expiresInSeconds);
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: { signedUrl: result.data.signedUrl }, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function uploadContentMedia(
  bucket: UploadBucket,
  folder: string,
  file: File,
  optimize = true,
): Promise<StorageOperation<{ path: string; mimeType: string; sizeBytes: number }>> {
  const validation = validateMediaFile(file, bucket);
  if (validation) return { data: null, error: validation };
  const cleanFolder = folder
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9_-]+/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/")
    .slice(0, 160);
  if (!cleanFolder) {
    return {
      data: null,
      error: { code: "invalid_folder", message: "A valid upload folder is required." },
    };
  }
  try {
    const prepared = optimize && file.type !== "application/pdf" ? await optimizeImage(file) : file;
    const validatedPrepared = validateMediaFile(prepared, bucket);
    if (validatedPrepared) return { data: null, error: validatedPrepared };
    const extensionByType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    };
    const uploadName = `${prepared.name.replace(/\.[^.]+$/, "")}.${extensionByType[prepared.type]}`;
    const path = `${cleanFolder}/${safeStorageFileName(uploadName)}`;
    const result = await requireSupabase().storage.from(bucket).upload(path, prepared, {
      cacheControl: "3600",
      upsert: false,
      contentType: prepared.type,
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return {
      data: {
        path: result.data.path,
        mimeType: prepared.type,
        sizeBytes: prepared.size,
      },
      error: null,
    };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function deleteContentMedia(
  bucket: UploadBucket,
  path: string,
): Promise<StorageOperation<null>> {
  try {
    const result = await requireSupabase().storage.from(bucket).remove([path]);
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: null, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}
