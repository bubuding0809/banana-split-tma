import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";

export default function Example() {
  return (
    <Timeline>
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
}
