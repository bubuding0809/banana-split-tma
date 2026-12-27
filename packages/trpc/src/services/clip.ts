import type { Logger } from "@repo/logger";

/**
 * A moving picture from `apps/lambda/public`. Everybody gets the same, so there
 * is nothing of anybody in it. Without one the message still goes out.
 */
export async function fetchClip(
  filename: string,
  log: Logger
): Promise<Buffer | undefined> {
  try {
    const response = await fetch(
      new URL(filename, process.env.PUBLIC_API_URL),
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!response.ok) throw new Error(`No clip: ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  } catch (err) {
    log.error({ err, filename }, "telegram.clip.failed");
    return undefined;
  }
}
