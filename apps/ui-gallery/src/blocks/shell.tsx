import {
  type ComponentType,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ChevronLeftIcon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import { Screen } from "@repo/ui/components/screen";

/**
 * Stand-in for the real app around a screen: router, Telegram's native back
 * button, and Telegram's native bottom buttons. Nothing here ships.
 */
export type Params = Record<string, unknown>;
export interface ScreenBlock {
  id: string;
  title: string;
  /** Real file under apps/web/src/components/features. */
  source: string;
  /** Hides the title, for pages that start with a hero. */
  plain?: boolean;
  Component: ComponentType<{ params: Params }>;
}
export interface DrawerBlock {
  id: string;
  title: string;
  source: string;
  /** Renders `<DrawerBody>` and, if needed, `<DrawerFooter>`. */
  Component: ComponentType<{ params: Params; close: () => void }>;
}
export interface Area {
  title: string;
  screens: ScreenBlock[];
  drawers: DrawerBlock[];
}

interface Nav {
  push: (screenId: string, params?: Params) => void;
  back: () => void;
  open: (drawerId: string, params?: Params) => void;
}
const NavContext = createContext<Nav | null>(null);
export const useNav = () => {
  const nav = useContext(NavContext);
  if (!nav) throw new Error("useNav needs <BlockApp>");
  return nav;
};

interface Entry {
  key: number;
  id: string;
  params: Params;
}

const BlockDrawer = ({
  block,
  params,
  onClosed,
}: {
  block: DrawerBlock;
  params: Params;
  onClosed: () => void;
}) => {
  const [open, setOpen] = useState(true);
  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => !isOpen && onClosed()}
    >
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>
            {typeof params.title === "string" ? params.title : block.title}
          </DrawerTitle>
        </DrawerHeader>
        <block.Component params={params} close={() => setOpen(false)} />
      </DrawerContent>
    </Drawer>
  );
};

let nextKey = 0;

export const BlockApp = ({
  areas,
  initial,
  dark,
  onToggleTheme,
}: {
  areas: Area[];
  /** Screen or drawer id. */
  initial: string;
  dark: boolean;
  onToggleTheme: () => void;
}) => {
  const screens = areas.flatMap((area) => area.screens);
  const drawers = areas.flatMap((area) => area.drawers);
  const startsOnDrawer = drawers.some(({ id }) => id === initial);
  const [stack, setStack] = useState<Entry[]>(() => [
    { key: nextKey++, id: startsOnDrawer ? "group" : initial, params: {} },
  ]);
  const [opened, setOpened] = useState<Entry[]>(() =>
    startsOnDrawer ? [{ key: nextKey++, id: initial, params: {} }] : []
  );

  const nav = useMemo<Nav>(
    () => ({
      push: (id, params = {}) =>
        setStack((entries) => [...entries, { key: nextKey++, id, params }]),
      back: () =>
        setStack((entries) => {
          if (entries.length > 1) return entries.slice(0, -1);
          location.hash = "";
          return entries;
        }),
      open: (id, params = {}) =>
        setOpened((entries) => [...entries, { key: nextKey++, id, params }]),
    }),
    []
  );

  const top = stack.at(-1);
  const screen = screens.find(({ id }) => id === top?.id);
  useEffect(() => {
    scrollTo(0, 0);
  }, [top?.key]);
  if (!top || !screen) throw new Error(`Unknown screen "${top?.id}"`);

  return (
    <NavContext value={nav}>
      <Screen
        key={top.key}
        data-screen={screen.id}
        className="mx-auto min-h-dvh max-w-[640px] pb-32"
      >
        <header className="grid grid-cols-[44px_1fr_44px] items-center px-4 pb-5 pt-[max(12px,env(safe-area-inset-top))]">
          <Button
            variant="glass"
            size="icon"
            aria-label="Back"
            onClick={nav.back}
          >
            <ChevronLeftIcon className="size-[26px]" />
          </Button>
          <span className="text-body truncate text-center font-semibold">
            {!screen.plain && screen.title}
          </span>
          <Button
            variant="glass"
            size="icon"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={onToggleTheme}
          >
            {dark ? (
              <SunIcon className="size-[22px]" />
            ) : (
              <MoonIcon className="size-[22px]" />
            )}
          </Button>
        </header>
        <screen.Component params={top.params} />
      </Screen>
      {opened.map(({ key, id, params }) => {
        const block = drawers.find((drawer) => drawer.id === id);
        if (!block) throw new Error(`Unknown drawer "${id}"`);
        return (
          <BlockDrawer
            key={key}
            block={block}
            params={params}
            onClosed={() =>
              setOpened((entries) =>
                entries.filter((entry) => entry.key !== key)
              )
            }
          />
        );
      })}
    </NavContext>
  );
};

/** Telegram draws these natively in the real app. Screens only, not drawers. */
export const NativeButtons = ({ children }: { children: ReactNode }) => (
  <div className="from-background bg-linear-to-t fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[640px] gap-2.5 from-55% to-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-6 [&>*]:flex-1">
    {children}
  </div>
);
