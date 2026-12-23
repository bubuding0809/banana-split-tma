import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import {
  PageHeader,
  PageHeaderAmount,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";

export default function Example() {
  return (
    <PageHeader>
      <PageHeaderMedia>
        <Avatar size={100}>
          <AvatarFallback seed="japan">🍌</AvatarFallback>
        </Avatar>
      </PageHeaderMedia>
      <PageHeaderTitle>Japan Trip</PageHeaderTitle>
      <PageHeaderDescription>4 members</PageHeaderDescription>
      <PageHeaderAmount className="text-destructive">$74.70</PageHeaderAmount>
    </PageHeader>
  );
}
