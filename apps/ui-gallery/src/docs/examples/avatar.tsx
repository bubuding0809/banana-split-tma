import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarFrame,
  AvatarGroup,
  AvatarGroupCount,
} from "@repo/ui/components/avatar";

export default function Example() {
  return (
    <div className="flex items-center justify-around p-4">
      <Avatar size={64}>
        <AvatarFallback seed="alex">A</AvatarFallback>
      </Avatar>
      <AvatarFrame>
        <Avatar>
          <AvatarFallback seed="sam">S</AvatarFallback>
        </Avatar>
        <AvatarBadge>2</AvatarBadge>
      </AvatarFrame>
      <AvatarGroup>
        <Avatar size={30}>
          <AvatarFallback seed="alex">A</AvatarFallback>
        </Avatar>
        <Avatar size={30}>
          <AvatarFallback seed="sam">S</AvatarFallback>
        </Avatar>
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
    </div>
  );
}
