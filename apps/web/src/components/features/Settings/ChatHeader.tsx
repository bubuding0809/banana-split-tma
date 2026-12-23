import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@repo/ui/components/avatar";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import { Skeleton } from "@repo/ui/components/skeleton";
import MemberAvatar from "@/components/ui/MemberAvatar";

interface MemberPreview {
  id: string;
  firstName: string;
  lastName: string | null;
}

interface ChatHeaderProps {
  avatarUrl?: string;
  title: string;
  subtitle: string;
  /** Preview avatars for the member-stack (group only). Pass [] to hide. */
  members?: MemberPreview[];
  /** Total member count, used for the "+N" overflow chip. */
  memberCount?: number;
  onMembersClick?: () => void;
  /** Skeleton the title/subtitle while the parent's chat query is pending. */
  loading?: boolean;
  /** Skeleton the avatar stack while the parent's members query is pending. Group only. */
  membersLoading?: boolean;
}

const MAX_PREVIEW = 4;
const SKELETON_STACK_COUNT = 4;
const STACK_AVATAR_SIZE = 30;

export default function ChatHeader({
  avatarUrl,
  title,
  subtitle,
  members = [],
  memberCount = 0,
  onMembersClick,
  loading = false,
  membersLoading = false,
}: ChatHeaderProps) {
  const previewMembers = members.slice(
    0,
    MAX_PREVIEW - (memberCount > MAX_PREVIEW ? 1 : 0)
  );
  const overflow = Math.max(0, memberCount - previewMembers.length);

  return (
    <PageHeader className="pt-4">
      <PageHeaderMedia>
        <Avatar size={100}>
          {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
          <AvatarFallback seed={title}>
            {loading ? "" : title.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </PageHeaderMedia>
      {loading ? (
        <div role="status" aria-label="Loading group">
          <Skeleton className="mx-auto mt-1 h-7 w-40" />
          <Skeleton className="mx-auto mt-2.5 h-4 w-32" />
        </div>
      ) : (
        <>
          <PageHeaderTitle>{title}</PageHeaderTitle>
          <PageHeaderDescription>{subtitle}</PageHeaderDescription>
        </>
      )}

      {membersLoading ? (
        <AvatarGroup
          aria-hidden
          className="mt-3 [--avatar-ring:var(--background)]"
        >
          {Array.from({ length: SKELETON_STACK_COUNT }, (_, i) => (
            <Skeleton key={i} className="size-[30px] rounded-full" />
          ))}
        </AvatarGroup>
      ) : previewMembers.length > 0 ? (
        <button
          type="button"
          onClick={onMembersClick}
          className="mt-1 flex min-h-11 cursor-pointer items-center"
          aria-label="View members"
        >
          <AvatarGroup className="[--avatar-ring:var(--background)]">
            {previewMembers.map((member) => (
              <MemberAvatar
                key={member.id}
                userId={Number(member.id)}
                size={STACK_AVATAR_SIZE}
              />
            ))}
            {overflow > 0 && (
              <AvatarGroupCount size={STACK_AVATAR_SIZE}>
                +{overflow}
              </AvatarGroupCount>
            )}
          </AvatarGroup>
        </button>
      ) : null}
    </PageHeader>
  );
}
