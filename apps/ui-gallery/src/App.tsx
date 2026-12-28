import { useEffect, useState } from "react";
import {
  ChevronLeftIcon,
  MoonIcon,
  SmartphoneIcon,
  SunIcon,
} from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellChevron,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Screen } from "@repo/ui/components/screen";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { getLook, setLook } from "@repo/ui/lib/platform";
import { AREAS } from "./blocks";
import { BlockApp } from "./blocks/shell";
import { GROUPS } from "./pages";

const readPage = () => location.hash.replace(/^#\/?/, "");

const IndexSection = ({
  title,
  items,
}: {
  title: string;
  items: { id: string; title: string }[];
}) =>
  items.length > 0 && (
    <Section>
      <SectionHeader>{title}</SectionHeader>
      <SectionContent>
        {items.map((item) => (
          <Cell key={item.id} render={<a href={`#/${item.id}`} />}>
            <CellContent>
              <CellTitle>{item.title}</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
        ))}
      </SectionContent>
    </Section>
  );

const App = () => {
  const [page, setPage] = useState(readPage);
  const [dark, setDark] = useState(
    () => new URLSearchParams(location.search).get("theme") !== "light"
  );

  const [look, setLookState] = useState(getLook);
  const otherLook = look === "ios" ? "android" : "ios";

  useEffect(() => {
    const onHashChange = () => {
      setPage(readPage());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    // Popups portal to the body, so the theme class goes above it.
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  // iOS only applies :active when a touch listener exists.
  useEffect(() => {
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  }, []);

  const demo = GROUPS.flatMap((group) => group.pages).find(
    ({ id }) => id === page
  );

  const block = AREAS.flatMap((area) => [
    ...area.screens,
    ...area.drawers,
  ]).find(({ id }) => `blocks/${id}` === page);
  if (block)
    return (
      <SnackbarProvider>
        <BlockApp
          key={page}
          areas={AREAS}
          initial={block.id}
          dark={dark}
          onToggleTheme={() => setDark(!dark)}
        />
      </SnackbarProvider>
    );

  return (
    <SnackbarProvider>
      <Screen className="mx-auto min-h-dvh max-w-[640px] pb-12">
        <header className="grid grid-cols-[44px_1fr_44px] items-center px-4 pb-5 pt-[max(12px,env(safe-area-inset-top))]">
          {demo ? (
            <Button
              variant="glass"
              size="icon"
              aria-label="Back"
              onClick={() => (location.hash = "")}
            >
              <ChevronLeftIcon className="size-[26px]" />
            </Button>
          ) : (
            <Button
              variant="glass"
              size="icon"
              aria-label={`Use ${otherLook === "ios" ? "iOS" : "Android"} look`}
              onClick={() => {
                setLook(otherLook);
                setLookState(otherLook);
              }}
            >
              <SmartphoneIcon className="size-[22px]" />
            </Button>
          )}
          <h1 className="text-body truncate text-center font-semibold">
            {demo?.title ?? "UI gallery"}
          </h1>
          <Button
            variant="glass"
            size="icon"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={() => setDark(!dark)}
          >
            {dark ? (
              <SunIcon className="size-[22px]" />
            ) : (
              <MoonIcon className="size-[22px]" />
            )}
          </Button>
        </header>
        {demo ? (
          <demo.Demo />
        ) : (
          <>
            {GROUPS.map((group) => (
              <IndexSection
                key={group.title}
                title={group.title}
                items={group.pages}
              />
            ))}
            {AREAS.map(({ title, screens, drawers }) => (
              <IndexSection
                key={title}
                title={`Banana Split: ${title}`}
                items={[...screens, ...drawers].map((item) => ({
                  id: `blocks/${item.id}`,
                  title: item.title,
                }))}
              />
            ))}
          </>
        )}
      </Screen>
    </SnackbarProvider>
  );
};

export default App;
