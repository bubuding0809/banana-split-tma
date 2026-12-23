import { BellIcon, UsersIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  return (
    <>
      <Section>
        <SectionContent>
          <Cell render={<button type="button" />}>
            <CellMedia>
              <IconTile color="blue">
                <UsersIcon />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Members</CellTitle>
            </CellContent>
            <CellAction>4</CellAction>
            <CellChevron />
          </Cell>
          <Cell render={<button type="button" />}>
            <CellMedia>
              <IconTile color="orange">
                <BellIcon />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Alerts</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
        </SectionContent>
      </Section>
      <Section>
        <SectionContent>
          <Cell>
            <CellMedia variant="avatar">
              <Avatar>
                <AvatarFallback seed="alex">A</AvatarFallback>
              </Avatar>
            </CellMedia>
            <CellContent>
              <CellTitle>Alex Carter</CellTitle>
              <CellDescription>Ramen dinner</CellDescription>
            </CellContent>
            <CellAside>
              <span className="text-destructive">$24.50</span>
              <CellCaption>you owe</CellCaption>
            </CellAside>
          </Cell>
          <Cell tone="destructive" render={<button type="button" />}>
            <CellContent>
              <CellTitle>Leave group</CellTitle>
            </CellContent>
          </Cell>
        </SectionContent>
      </Section>
    </>
  );
}
