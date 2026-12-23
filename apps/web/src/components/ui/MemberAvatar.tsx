import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import { useMemberPhotoUrl } from "@/hooks/useMemberPhotoUrl";
import { getAnimalAvatarEmoji } from "@/utils/emoji";

interface MemberAvatarProps {
  userId: number;
  size?: number;
}

/** `ChatMemberAvatar` for pages that use @repo/ui. */
const MemberAvatar = ({ userId, size }: MemberAvatarProps) => {
  const src = useMemberPhotoUrl(userId);
  return (
    <Avatar size={size}>
      {src && <AvatarImage src={src} alt="" />}
      <AvatarFallback seed={String(userId)}>
        {getAnimalAvatarEmoji(String(userId))}
      </AvatarFallback>
    </Avatar>
  );
};

export default MemberAvatar;
