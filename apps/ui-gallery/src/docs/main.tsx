import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import examples from "virtual:docs-examples";
import { Button, buttonVariants } from "@repo/ui/components/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@repo/ui/components/drawer";
import { COMPONENT_GROUPS, COMPONENTS, type ComponentPage } from "./content";
import { GUIDES } from "./guides";
import { Block, Code, Mono, PageTitle, Phone } from "./parts";
import install from "./snippets/install.sh?snippet";
import "./docs.css";

const REPO = "https://github.com/bubuding0809/banana-split-tma";
const NAV = [
  {
    title: "Guides",
    items: GUIDES.map(({ id, title }) => ({ path: id, title })),
  },
  ...COMPONENT_GROUPS.map(({ title, pages }) => ({
    title,
    items: pages.map((page) => ({
      path: `components/${page.id}`,
      title: page.title,
    })),
  })),
];
const ORDER = NAV.flatMap(({ items }) => items);

const Nav = ({ path, onPick }: { path: string; onPick?: () => void }) => (
  <nav aria-label="Pages" className="grid gap-6">
    {NAV.map(({ title, items }) => (
      <div key={title}>
        <div className="text-section-label text-footnote mb-1 px-3 font-semibold">
          {title}
        </div>
        {items.map((item) => (
          <a
            key={item.path}
            href={`#/${item.path}`}
            onClick={onPick}
            aria-current={item.path === path ? "page" : undefined}
            className="hover:bg-lens focus-visible:outline-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground text-callout block rounded-xl px-3 py-1.5 outline-offset-2"
          >
            {item.title}
          </a>
        ))}
      </div>
    ))}
  </nav>
);

const ComponentDoc = ({
  page: { id, title, text, tips },
  dark,
}: {
  page: ComponentPage;
  dark: boolean;
}) => {
  const example = examples[id];
  if (!example) throw new Error(`No example for ${id}`);
  return (
    <>
      <PageTitle title={title}>{text}</PageTitle>
      <div className="mb-10 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
        <Phone
          title={`${title} example`}
          src={`preview.html#/${id}`}
          dark={dark}
          className="mx-auto h-[560px] xl:sticky xl:top-20 xl:order-2"
        />
        <Code snippet={example} />
      </div>
      {tips && (
        <Block title="Good to know">
          <ul className="grid max-w-[65ch] list-disc gap-2 pl-5 text-[17px] leading-[26px]">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </Block>
      )}
      <Block title="Parts">
        <div className="flex flex-wrap gap-2">
          {example.parts.map((part) => (
            <Mono key={part}>{part}</Mono>
          ))}
        </div>
        <a
          className="text-primary w-fit underline-offset-4 hover:underline"
          href={`${REPO}/blob/main/packages/ui/src/components/${id}.tsx`}
        >
          Every option, in the source
        </a>
      </Block>
    </>
  );
};

const Home = ({ dark }: { dark: boolean }) => (
  <>
    <div className="mb-14 grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        <h1 className="text-[clamp(38px,5vw,60px)] font-bold leading-[1.04] tracking-tight">
          Mini Apps that look like Telegram
        </h1>
        <p className="text-section-label mt-5 max-w-[46ch] text-[20px] leading-[29px]">
          {COMPONENTS.length} React components that look and move like native
          Telegram on iPhone. Built with Base UI and Tailwind CSS.
        </p>
        <Code snippet={install} className="mt-8 max-w-[460px]" />
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="#/install" className={buttonVariants()}>
            Get started
          </a>
          <a
            href="gallery.html"
            className={buttonVariants({ variant: "secondary" })}
          >
            Open the full gallery
          </a>
        </div>
      </div>
      <Phone
        title="A whole app built with these components"
        src="gallery.html#/blocks/group"
        dark={dark}
        className="mx-auto h-[680px]"
      />
    </div>
    {COMPONENT_GROUPS.map(({ title, pages }) => (
      <Block key={title} title={title}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {pages.map((page) => (
            <a
              key={page.id}
              href={`#/components/${page.id}`}
              className="bg-card rounded-card hover:bg-press focus-visible:outline-primary block px-5 py-4 outline-offset-2"
            >
              <div className="text-body font-semibold">{page.title}</div>
              <div className="text-section-label text-callout mt-1">
                {page.text}
              </div>
            </a>
          ))}
        </div>
      </Block>
    ))}
  </>
);

const Pager = ({ path }: { path: string }) => {
  const index = ORDER.findIndex((item) => item.path === path);
  const previous = ORDER[index - 1];
  const next = ORDER[index + 1];
  const link = "text-primary flex items-center gap-1 py-2 hover:underline";
  return (
    <nav
      aria-label="Previous and next"
      className="border-border mt-12 flex justify-between border-t pt-4"
    >
      {previous ? (
        <a className={link} href={`#/${previous.path}`}>
          <ChevronLeftIcon aria-hidden className="size-5" />
          {previous.title}
        </a>
      ) : (
        <span />
      )}
      {next && (
        <a className={link} href={`#/${next.path}`}>
          {next.title}
          <ChevronRightIcon aria-hidden className="size-5" />
        </a>
      )}
    </nav>
  );
};

const readPath = () => location.hash.replace(/^#\/?/, "");

const Docs = () => {
  const [path, setPath] = useState(readPath);
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(() => {
    const theme = new URLSearchParams(location.search).get("theme");
    return theme
      ? theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    const onHashChange = () => {
      setPath(readPath());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const guide = GUIDES.find(({ id }) => id === path);
  const component = COMPONENTS.find(({ id }) => `components/${id}` === path);
  const title = guide?.title ?? component?.title;
  useEffect(() => {
    document.title = title
      ? `${title} · @banananasplitz/ui`
      : "@banananasplitz/ui";
  }, [title]);

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="bg-background/85 border-border sticky top-0 z-10 border-b backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center gap-2 px-4">
          <Drawer open={menu} onOpenChange={setMenu}>
            <DrawerTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="-ml-2 lg:hidden"
                  aria-label="Menu"
                />
              }
            >
              <MenuIcon className="size-6" />
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Pages</DrawerTitle>
              </DrawerHeader>
              <DrawerBody className="px-5 pb-8">
                <Nav path={path} onPick={() => setMenu(false)} />
              </DrawerBody>
            </DrawerContent>
          </Drawer>
          <a href="#/" className="text-body mr-auto truncate font-semibold">
            🍌 @banananasplitz/ui
          </a>
          <a
            href={REPO}
            className="text-callout hover:text-primary px-2 max-sm:hidden"
          >
            GitHub
          </a>
          <a
            href="https://www.npmjs.com/package/@banananasplitz/ui"
            className="text-callout hover:text-primary px-2 max-sm:hidden"
          >
            npm
          </a>
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={() => setDark(!dark)}
          >
            {dark ? (
              <SunIcon className="size-[22px]" />
            ) : (
              <MoonIcon className="size-[22px]" />
            )}
          </Button>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1320px]">
        <aside className="sticky top-14 h-[calc(100dvh-56px)] w-60 shrink-0 overflow-y-auto px-3 py-6 max-lg:hidden">
          <Nav path={path} />
        </aside>
        <main
          key={path}
          className="min-w-0 flex-1 px-4 pb-20 pt-8 sm:px-8 lg:pt-10"
        >
          {guide ? (
            <guide.Page />
          ) : component ? (
            <ComponentDoc page={component} dark={dark} />
          ) : (
            <Home dark={dark} />
          )}
          {title && <Pager path={path} />}
        </main>
      </div>
    </div>
  );
};

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(
  <StrictMode>
    <Docs />
  </StrictMode>
);
