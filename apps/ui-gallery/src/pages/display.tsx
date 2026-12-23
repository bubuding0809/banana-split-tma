import { ActionBar, ActionBarItem } from "@repo/ui/components/action-bar";
import { useState } from "react";
import {
  BellIcon,
  ChartColumnIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import {
  Banner,
  BannerClose,
  BannerContent,
  BannerDescription,
  BannerTitle,
} from "@repo/ui/components/banner";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { CodeBlock } from "@repo/ui/components/code-block";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import {
  PageHeader,
  PageHeaderAmount,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import { Progress } from "@repo/ui/components/progress";
import { Quote } from "@repo/ui/components/quote";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Spinner } from "@repo/ui/components/spinner";
import { Steps } from "@repo/ui/components/steps";
import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";

export const BadgeDemo = () => (
  <Section>
    <SectionContent>
      <Cell>
        <CellContent>
          <CellTitle>Count</CellTitle>
        </CellContent>
        <CellAction>
          <Badge>4</Badge>
          <Badge variant="muted">128</Badge>
        </CellAction>
      </Cell>
      <Cell>
        <CellContent>
          <CellTitle>Label</CellTitle>
        </CellContent>
        <CellAction>
          <Badge size="label" variant="success">
            Settled
          </Badge>
          <Badge size="label" variant="destructive">
            Overdue
          </Badge>
          <Badge size="label" variant="info">
            Weekly
          </Badge>
        </CellAction>
      </Cell>
    </SectionContent>
  </Section>
);

export const StepsDemo = () => {
  const [current, setCurrent] = useState(1);
  return (
    <Section>
      <SectionContent className="grid gap-4 p-4">
        <Steps steps={["Amount", "Paid by", "Split mode"]} current={current} />
        <Button
          variant="secondary"
          onClick={() => setCurrent((current + 1) % 4)}
        >
          Next step
        </Button>
      </SectionContent>
    </Section>
  );
};

export const BannerDemo = () => {
  const [visible, setVisible] = useState(true);
  return (
    <Section>
      <SectionContent>
        {visible && (
          <Banner>
            <BellIcon aria-hidden />
            <BannerContent>
              <BannerTitle>Reminders are off</BannerTitle>
              <BannerDescription>
                Turn them on so nobody forgets to pay.
              </BannerDescription>
            </BannerContent>
            <BannerClose onClick={() => setVisible(false)} />
          </Banner>
        )}
        <div className="p-4">
          <div className="grid gap-3">
            <Quote>
              Wanna bring those friends who refuse to open the mini app?
            </Quote>
            <Quote variant="destructive">Settle up before you leave.</Quote>
          </div>
        </div>
      </SectionContent>
    </Section>
  );
};

export const EmptyDemo = () => (
  <Section>
    <SectionContent>
      <Empty>
        <EmptyMedia>🍌</EmptyMedia>
        <EmptyTitle>No expenses yet</EmptyTitle>
        <EmptyDescription>
          Add the first one and it shows up here.
        </EmptyDescription>
        <EmptyContent>
          <Button>Add expense</Button>
        </EmptyContent>
      </Empty>
    </SectionContent>
  </Section>
);

export const LoadingDemo = () => (
  <Section>
    <SectionContent>
      <div className="p-4">
        <Progress value={62} aria-label="Import" />
      </div>
      <Cell>
        <CellContent>
          <CellTitle>Refreshing rates</CellTitle>
        </CellContent>
        <CellAction>
          <Spinner />
        </CellAction>
      </Cell>
      {[150, 110].map((width) => (
        <Cell key={width}>
          <CellMedia variant="avatar">
            <Skeleton className="size-10 rounded-full" />
          </CellMedia>
          <CellContent className="gap-2">
            <Skeleton style={{ width }} />
            <Skeleton className="h-3" style={{ width: width * 1.4 }} />
          </CellContent>
        </Cell>
      ))}
    </SectionContent>
  </Section>
);

export const HeaderDemo = () => (
  <PageHeader>
    <PageHeaderMedia>
      <Avatar size={100}>
        <AvatarFallback seed="japan">🍌</AvatarFallback>
      </Avatar>
    </PageHeaderMedia>
    <PageHeaderTitle>Japan Trip</PageHeaderTitle>
    <PageHeaderDescription>Group · 4 members</PageHeaderDescription>
    <PageHeaderAmount className="text-destructive">$74.70</PageHeaderAmount>
    <PageHeaderDescription>you owe</PageHeaderDescription>
  </PageHeader>
);

export const TimelineDemo = () => (
  <Timeline>
    <TimelineItem>
      <TimelineTitle>
        Tap the <Badge size="label">Let&apos;s go</Badge> button
      </TimelineTitle>
    </TimelineItem>
    <TimelineItem>
      <TimelineTitle>Pick your contacts</TimelineTitle>
      <TimelineDescription>
        The bot opens Telegram&apos;s contact picker.
      </TimelineDescription>
    </TimelineItem>
    <TimelineItem>
      <TimelineTitle>Swipe back to the app</TimelineTitle>
    </TimelineItem>
  </Timeline>
);

export const FloatingDemo = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Section>
        <SectionContent>
          <Cell>
            <CellContent>
              <CellTitle>{open ? "Opened" : "Closed"}</CellTitle>
            </CellContent>
          </Cell>
        </SectionContent>
      </Section>
      <FloatingBar
        render={<button type="button" onClick={() => setOpen(!open)} />}
      >
        <span className="font-semibold">Dec 2026</span>
        <span className="text-destructive font-semibold">$192.11</span>
      </FloatingBar>
    </>
  );
};

export const CodeDemo = () => (
  <Section>
    <SectionContent>
      <CodeBlock>npm install --global example-cli</CodeBlock>
      <Separator />
      <CodeBlock>{"example login --token example-token-1234"}</CodeBlock>
    </SectionContent>
  </Section>
);

export const ActionDemo = () => {
  const [last, setLast] = useState("nothing");
  return (
    <>
      <ActionBar>
        <ActionBarItem onClick={() => setLast("charts")}>
          <ChartColumnIcon />
          Charts
        </ActionBarItem>
        <ActionBarItem onClick={() => setLast("edit")}>
          <PencilIcon />
          Edit
        </ActionBarItem>
        <ActionBarItem variant="destructive" onClick={() => setLast("delete")}>
          <Trash2Icon />
          Delete
        </ActionBarItem>
      </ActionBar>
      <Section>
        <SectionContent className="flex h-11 items-center justify-center gap-4">
          <span>Tapped</span>
          <Separator orientation="vertical" />
          <span>{last}</span>
        </SectionContent>
      </Section>
    </>
  );
};
