import { getAnimalAvatarEmoji } from "@/utils/emoji";
import { Avatar, ImageProps } from "@telegram-apps/telegram-ui";
import { useState } from "react";
import { useMemberPhotoUrl } from "@/hooks/useMemberPhotoUrl";

interface ChatMemberProps {
  userId: number;
  size?: ImageProps["size"];
}

const ChatMemberAvatar = ({ userId, size = 24 }: ChatMemberProps) => {
  const photoUrl = useMemberPhotoUrl(userId);
  const [failed, setFailed] = useState(false);
  const src = failed ? undefined : photoUrl;

  if (!src) {
    return (
      <Avatar size={size}>{getAnimalAvatarEmoji(userId.toString())}</Avatar>
    );
  }

  return (
    <Avatar
      size={size}
      src={src}
      onError={() => setFailed(true)}
      fallbackIcon={getAnimalAvatarEmoji(userId.toString())}
    />
  );
};

export default ChatMemberAvatar;
