import { initData, initDataRaw, useSignal } from "@telegram-apps/sdk-react";

const TRPC_URL = import.meta.env.VITE_TRPC_URL;
// VITE_TRPC_URL points to the lambda's /api/trpc — derive the
// sibling /api/avatar base.
const AVATAR_BASE = TRPC_URL
  ? TRPC_URL.replace(/\/api\/trpc\/?$/, "/api/avatar")
  : "/api/avatar";

/** A member's Telegram photo. Undefined when there is no way to load one. */
export const useMemberPhotoUrl = (userId: number): string | undefined => {
  const tUser = useSignal(initData.user);
  const rawAuth = initDataRaw();
  // Self → use the Telegram CDN URL from initData (no backend hit).
  if (tUser?.id === userId && tUser.photoUrl) return tUser.photoUrl;
  // Others → proxy. Drop out if we can't authenticate.
  if (!rawAuth) return undefined;
  return `${AVATAR_BASE}/${userId}?auth=${encodeURIComponent(rawAuth)}`;
};
