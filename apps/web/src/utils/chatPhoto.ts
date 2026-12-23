import { initDataRaw } from "@telegram-apps/sdk-react";

// VITE_TRPC_URL points to the lambda's /api/trpc. The photos are next to it.
const TRPC_URL: string | undefined = import.meta.env.VITE_TRPC_URL;
const CHAT_PHOTO_BASE = TRPC_URL
  ? TRPC_URL.replace(/\/api\/trpc\/?$/, "/api/chat-photo")
  : "/api/chat-photo";

export const getChatPhotoUrl = (chatId: number) => {
  const rawAuth = initDataRaw();
  return rawAuth
    ? `${CHAT_PHOTO_BASE}/${chatId}?auth=${encodeURIComponent(rawAuth)}`
    : undefined;
};
