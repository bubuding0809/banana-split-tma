import { useState } from "react";
import {
  EllipsisIcon,
  GlobeIcon,
  InfoIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/ui/components/alert-dialog";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@repo/ui/components/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Input } from "@repo/ui/components/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ui/components/popover";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";

const Row = ({ children }: { children: string }) => (
  <>
    <CellContent>
      <CellTitle>{children}</CellTitle>
    </CellContent>
    <CellChevron />
  </>
);

const DeleteAlert = ({ onConfirm }: { onConfirm?: () => void }) => (
  <AlertDialogContent>
    <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
    <AlertDialogDescription>
      Everyone&apos;s balance will change. The group gets a message.
    </AlertDialogDescription>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction variant="destructive" onClick={onConfirm}>
        Delete
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
);

export const DrawerDemo = () => {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [tall, setTall] = useState(false);
  return (
    <Section>
      <SectionContent>
        <Drawer>
          <Cell render={<DrawerTrigger />}>
            <Row>Long drawer</Row>
          </Cell>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Transactions</DrawerTitle>
              <DrawerDescription>30 this month</DrawerDescription>
            </DrawerHeader>
            <DrawerBody>
              <Section>
                <SectionContent>
                  {Array.from({ length: 30 }, (_, index) => (
                    <Cell key={index}>
                      <CellContent>
                        <CellTitle>Item {index + 1}</CellTitle>
                      </CellContent>
                      <CellAction>${(index + 1) * 5}</CellAction>
                    </Cell>
                  ))}
                </SectionContent>
              </Section>
            </DrawerBody>
          </DrawerContent>
        </Drawer>
        <Cell
          render={
            <button
              type="button"
              onClick={() => {
                setMounted(true);
                setOpen(true);
              }}
            />
          }
        >
          <Row>Mounted already open</Row>
        </Cell>
        <Drawer>
          <Cell render={<DrawerTrigger />}>
            <Row>With a form, a footer and an alert</Row>
          </Cell>
          <DrawerContent>
            <DrawerHeader
              action={
                <Button variant="glass" size="toolbar">
                  Edit
                </Button>
              }
            >
              <DrawerTitle>Expense</DrawerTitle>
            </DrawerHeader>
            <DrawerBody>
              <Section className="mb-0">
                <SectionContent>
                  <Cell render={<label />}>
                    <Input placeholder="Description" aria-label="Description" />
                  </Cell>
                </SectionContent>
              </Section>
            </DrawerBody>
            <DrawerFooter>
              <AlertDialog>
                <AlertDialogTrigger
                  render={<Button variant="destructive-secondary" />}
                >
                  Delete
                </AlertDialogTrigger>
                <DeleteAlert />
              </AlertDialog>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </SectionContent>
      {mounted && (
        <Drawer
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={(isOpen) => !isOpen && setMounted(false)}
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>From a route</DrawerTitle>
            </DrawerHeader>
            <DrawerBody className="px-8 pb-10">
              This drawer is mounted with open set to true and still slides up.
              <Button
                variant="secondary"
                className="mt-4 w-full"
                onClick={() => setTall(!tall)}
              >
                {tall ? "Shrink" : "Grow"}
              </Button>
              {tall && <div className="h-60" />}
            </DrawerBody>
          </DrawerContent>
        </Drawer>
      )}
    </Section>
  );
};

export const AlertDemo = () => {
  const [deleted, setDeleted] = useState(0);
  return (
    <Section>
      <SectionContent>
        <AlertDialog>
          <Cell tone="destructive" render={<AlertDialogTrigger />}>
            <CellContent>
              <CellTitle>Delete expense</CellTitle>
            </CellContent>
          </Cell>
          <DeleteAlert onConfirm={() => setDeleted(deleted + 1)} />
        </AlertDialog>
      </SectionContent>
      <SectionFooter>Deleted {deleted} times</SectionFooter>
    </Section>
  );
};

export const MenuDemo = () => {
  const [last, setLast] = useState("nothing");
  return (
    <>
      <div className="mx-4 mb-6 flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="glass" size="icon" aria-label="More" />}
          >
            <EllipsisIcon className="size-6" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => setLast("add")}>
              <PlusIcon />
              Add expense
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLast("currency")}>
              <GlobeIcon />
              Currency
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setLast("delete")}
            >
              <Trash2Icon />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Section>
        <SectionHeader>Picked: {last}</SectionHeader>
        <SectionContent>
          {["One", "Two", "Three", "Four"].map((title) => (
            <Cell key={title}>
              <CellContent>
                <CellTitle>{title}, some text behind the menu</CellTitle>
              </CellContent>
            </Cell>
          ))}
        </SectionContent>
      </Section>
    </>
  );
};

export const PopoverDemo = () => (
  <Section className="mt-32">
    <SectionContent>
      <Cell>
        <CellContent>
          <CellTitle>Converted total</CellTitle>
        </CellContent>
        <CellAction>
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="-my-3 -mr-3"
                  aria-label="More info"
                />
              }
            >
              <InfoIcon className="size-[21px]" />
            </PopoverTrigger>
            <PopoverContent>
              We convert everything using today&apos;s rate.
            </PopoverContent>
          </Popover>
        </CellAction>
      </Cell>
    </SectionContent>
  </Section>
);

export const SnackbarDemo = () => {
  const { show } = useSnackbar();
  const [undone, setUndone] = useState(0);
  return (
    <Section>
      <SectionContent>
        <Cell
          tone="primary"
          render={
            <button
              type="button"
              onClick={() => show({ title: "Link copied" })}
            />
          }
        >
          <CellContent>
            <CellTitle>Plain</CellTitle>
          </CellContent>
        </Cell>
        <Cell
          tone="primary"
          render={
            <button
              type="button"
              onClick={() =>
                show({
                  title: "Expense deleted",
                  description: "Ramen dinner, $98.00",
                  action: {
                    label: "Undo",
                    onClick: () => setUndone((count) => count + 1),
                  },
                })
              }
            />
          }
        >
          <CellContent>
            <CellTitle>With an action</CellTitle>
          </CellContent>
        </Cell>
      </SectionContent>
      <SectionFooter>Undone {undone} times</SectionFooter>
    </Section>
  );
};
