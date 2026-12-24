import { useCallback, useEffect, useState } from "react";

export type Session = {
  telegramId: number;
  username: string | null;
  firstName: string;
};

type State =
  | { status: "loading" }
  | { status: "authenticated"; session: Session }
  /** telegramLogin: the server has Telegram's new login set up. */
  | { status: "unauthenticated"; telegramLogin: boolean };

export function useSession() {
  const [state, setState] = useState<State>({ status: "loading" });

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (res.ok) {
        const session = (await res.json()) as Session;
        setState({ status: "authenticated", session });
      } else {
        const body = (await res.json().catch(() => ({}))) as {
          telegramLogin?: boolean;
        };
        setState({
          status: "unauthenticated",
          telegramLogin: body.telegramLogin === true,
        });
      }
    } catch {
      setState({ status: "unauthenticated", telegramLogin: false });
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    await refresh();
  }, [refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { state, refresh, logout };
}
