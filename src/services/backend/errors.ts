export type BackendError = {
  code: string;
  message: string;
};

export function toBackendError(error: unknown): BackendError {
  if (typeof error === "object" && error !== null) {
    const candidate = error as { code?: unknown; message?: unknown };
    if (typeof candidate.message === "string") {
      return {
        code: typeof candidate.code === "string" ? candidate.code : "unknown",
        message: candidate.message,
      };
    }
  }
  if (error instanceof Error) return { code: "unknown", message: error.message };
  return { code: "unknown", message: "An unexpected backend error occurred." };
}
