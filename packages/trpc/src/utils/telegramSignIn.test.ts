import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  decryptSession,
  encryptSession,
  SIGN_IN_GAP_MS,
  TelegramWaitError,
  withTelegramSignIn,
} from "./telegramSignIn.js";

const TOKEN = "123:made-up-token";
const soon = () => Date.now() + 5_000;
const telegramError = (code: number, text: string, seconds?: number) =>
  Object.assign(new Error(text), { code, text, seconds });

/** One row, with the two `where` shapes the code uses. */
const fakeDb = () => {
  let row: any = null;
  const table = {
    createMany: vi.fn(async ({ data }: any) => {
      row ??= {
        session: null,
        signedInAt: null,
        waitUntil: null,
        lockedBy: null,
        lockedUntil: null,
        ...data[0],
      };
    }),
    updateMany: vi.fn(async ({ where, data }: any) => {
      const free = !row.lockedUntil || row.lockedUntil < new Date();
      if (where.OR ? !free : row.lockedBy !== where.lockedBy)
        return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    }),
    findUniqueOrThrow: vi.fn(async () => ({ ...row })),
  };
  return { db: { telegramSignIn: table } as any, row: () => row };
};

const signIn = async (_: string | null, save: (s: string) => Promise<void>) => {
  await save("fresh");
  return "listed";
};

describe("the saved session", () => {
  it("can be read back only with the same bot token", () => {
    const stored = encryptSession("secret", TOKEN);
    expect(Buffer.from(stored, "base64").toString("latin1")).not.toContain(
      "secret"
    );
    expect(decryptSession(stored, TOKEN)).toBe("secret");
    expect(decryptSession(stored, "123:another-token")).toBeNull();
    expect(decryptSession("rubbish", TOKEN)).toBeNull();
  });
});

describe("withTelegramSignIn", () => {
  let fake: ReturnType<typeof fakeDb>;
  const run = (use: any, deadline = soon()) =>
    withTelegramSignIn(fake.db, TOKEN, deadline, use);
  beforeEach(() => {
    fake = fakeDb();
  });

  it("signs in once and uses the saved session after that", async () => {
    const first = vi.fn(signIn);
    await expect(run(first)).resolves.toBe("listed");
    expect(first.mock.calls[0]![0]).toBeNull();
    expect(fake.row().session).not.toContain("fresh");

    const second = vi.fn(async () => "again");
    await expect(run(second)).resolves.toBe("again");
    expect(second).toHaveBeenCalledWith("fresh", expect.any(Function));
    expect(fake.row().lockedUntil).toBeNull();
  });

  it("keeps the sign-in when the list itself fails", async () => {
    await expect(
      run(async (_: null, save: (s: string) => Promise<void>) => {
        await save("fresh");
        throw new Error("hidden");
      })
    ).rejects.toThrow("hidden");
    const next = vi.fn(async () => "ok");
    await run(next);
    expect(next).toHaveBeenCalledWith("fresh", expect.any(Function));
  });

  it("is never used by two at once", async () => {
    await run(signIn);
    let inside = 0;
    let most = 0;
    const use = async () => {
      most = Math.max(most, ++inside);
      await new Promise((resolve) => setTimeout(resolve, 30));
      inside--;
    };
    await Promise.all([run(use), run(use), run(use)]);
    expect(most).toBe(1);
  });

  it("gives up when others hold the lock past the deadline", async () => {
    await run(signIn);
    fake.row().lockedUntil = new Date(Date.now() + 60_000);
    fake.row().lockedBy = "somebody";
    const use = vi.fn();
    await expect(run(use, Date.now() + 300)).rejects.toThrow("too long");
    expect(use).not.toHaveBeenCalled();
    expect(fake.row().lockedBy).toBe("somebody");
  });

  it("takes over a lock that somebody left behind", async () => {
    await run(signIn);
    fake.row().lockedUntil = new Date(Date.now() - 1);
    fake.row().lockedBy = "crashed";
    await expect(run(async () => "ok")).resolves.toBe("ok");
  });

  it("remembers how long Telegram told us to wait", async () => {
    await expect(
      run(async () => {
        throw telegramError(420, "FLOOD_WAIT_%d", 3272);
      })
    ).rejects.toThrow("FLOOD_WAIT");
    const use = vi.fn();
    await expect(run(use)).rejects.toBeInstanceOf(TelegramWaitError);
    expect(use).not.toHaveBeenCalled();

    fake.row().waitUntil = new Date(Date.now() - 1);
    fake.row().signedInAt = new Date(Date.now() - SIGN_IN_GAP_MS - 1);
    await expect(run(signIn)).resolves.toBe("listed");
  });

  it.each([
    [401, "AUTH_KEY_UNREGISTERED"],
    [406, "AUTH_KEY_DUPLICATED"],
  ])("signs in again after %i %s, but not repeatedly", async (code, text) => {
    await run(signIn);
    fake.row().signedInAt = new Date(Date.now() - SIGN_IN_GAP_MS - 1);
    const use = vi.fn(
      async (session: string | null, save: (s: string) => Promise<void>) => {
        if (session) throw telegramError(code, text);
        return signIn(null, save);
      }
    );
    await expect(run(use)).resolves.toBe("listed");
    expect(use).toHaveBeenCalledTimes(2);

    // The new one is refused as well, right after signing in.
    await expect(run(use)).rejects.toBeInstanceOf(TelegramWaitError);
    expect(use).toHaveBeenCalledTimes(3);
  });

  it("does not sign in again right after a failed attempt", async () => {
    await expect(
      run(async () => {
        throw new Error("no network");
      })
    ).rejects.toThrow("no network");
    const use = vi.fn();
    await expect(run(use)).rejects.toBeInstanceOf(TelegramWaitError);
    expect(use).not.toHaveBeenCalled();
  });
});
