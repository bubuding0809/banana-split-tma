import { useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { trpcReact } from "@/utils/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BroadcastDetailSheet } from "./BroadcastDetailSheet";
import { Image as ImageIcon, MoreHorizontal, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function relativeTime(d: Date): string {
  const diff = Date.now() - new Date(d).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  return day === 1 ? "yesterday" : `${day}d ago`;
}

export function BroadcastHistoryPage() {
  const { broadcastId } = useParams<{ broadcastId?: string }>();
  const [search, setSearch] = useState("");
  const [failedOnly, setFailedOnly] = useState(false);
  const navigate = useNavigate();

  const list = trpcReact.admin.broadcastList.useInfiniteQuery(
    { limit: 25 },
    { getNextPageParam: (last) => last.nextCursor ?? undefined }
  );

  const resend = trpcReact.admin.broadcastResend.useMutation();
  const resume = trpcReact.admin.broadcastResumeSend.useMutation();
  const onResume = async (id: string) => {
    try {
      const r = await resume.mutateAsync({ broadcastId: id });
      toast.success(`Resumed — delivered to ${r.successCount}.`);
      list.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Resume failed");
    }
  };
  const onResendFailures = async (id: string) => {
    try {
      const r = await resend.mutateAsync({
        broadcastId: id,
        failuresOnly: true,
      });
      toast.success(
        `Re-sent to ${r.successCount}${r.failCount ? ` — ${r.failCount} failed` : ""}.`
      );
      list.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Resend failed");
    }
  };

  const rows = (list.data?.pages ?? [])
    .flatMap((p) => p.items)
    .filter((b) => {
      if (failedOnly && b.failCount === 0) return false;
      if (search && !b.text.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-3 border-b px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6 md:py-4">
        <h1 className="text-xl font-semibold">Broadcast history</h1>
        <div className="flex items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search preview…"
            type="search"
            aria-label="Search preview"
            className="md:h-8 md:w-60"
          />
          <Button
            size="sm"
            variant={failedOnly ? "default" : "outline"}
            onClick={() => setFailedOnly((v) => !v)}
          >
            Failed only
          </Button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {list.isLoading ? (
          <p className="text-muted-foreground p-6 text-sm">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground p-6 text-sm">
            No broadcasts yet.
          </p>
        ) : (
          <>
            <div className="bg-muted sticky top-0 z-10 hidden px-6 py-2 text-sm font-medium md:flex">
              <span className="w-28">Sent</span>
              <span className="flex-1 px-2">Preview</span>
              <span className="w-24 px-2">Delivered</span>
              <span className="w-40">Status</span>
            </div>
            <ul className="text-sm">
              {rows.map((b) => {
                const statusLabel =
                  b.status === "SENDING"
                    ? "Interrupted"
                    : b.retractedCount > 0
                      ? `${b.retractedCount} retracted`
                      : b.editedCount > 0
                        ? `${b.editedCount} edited`
                        : b.failCount > 0
                          ? "Partial failure"
                          : "Sent";
                return (
                  <li
                    key={b.id}
                    className="hover:bg-muted/50 flex items-center border-b pr-1 md:pr-6"
                  >
                    <NavLink
                      to={`/broadcast/history/${b.id}`}
                      className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-3 pl-4 md:flex-nowrap md:gap-x-0 md:py-2 md:pl-6"
                    >
                      <span className="flex min-w-0 items-center gap-2 max-md:w-full md:order-1 md:flex-1 md:px-2">
                        {b.mediaKind === "PHOTO" ? (
                          <ImageIcon className="size-3.5 shrink-0" />
                        ) : b.mediaKind ? (
                          <Paperclip className="size-3.5 shrink-0" />
                        ) : null}
                        <span className="line-clamp-2 break-words md:line-clamp-1">
                          {b.text || "(no text)"}
                        </span>
                      </span>
                      <span className="max-md:text-muted-foreground shrink-0 md:w-28">
                        {relativeTime(b.createdAt)}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 md:order-2 md:w-24 md:px-2",
                          b.failCount > 0
                            ? "text-amber-600"
                            : "max-md:text-muted-foreground"
                        )}
                      >
                        {b.successCount}/{b.totalRecipients}
                        <span className="md:hidden"> delivered</span>
                      </span>
                      <span className="max-md:text-muted-foreground shrink-0 md:order-3 md:w-32">
                        {statusLabel}
                      </span>
                    </NavLink>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="More"
                          className="max-md:size-11"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() =>
                            navigate(`/broadcast/history/${b.id}`)
                          }
                        >
                          Open detail
                        </DropdownMenuItem>
                        {b.failCount > 0 && (
                          <DropdownMenuItem
                            onSelect={() => onResendFailures(b.id)}
                          >
                            Resend to failures
                          </DropdownMenuItem>
                        )}
                        {b.status === "SENDING" &&
                          Date.now() - new Date(b.createdAt).getTime() >
                            10 * 60_000 && (
                            <DropdownMenuItem onSelect={() => onResume(b.id)}>
                              Resume send
                            </DropdownMenuItem>
                          )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {list.hasNextPage && (
          <div className="flex justify-center p-4">
            <Button
              variant="outline"
              size="sm"
              disabled={list.isFetchingNextPage}
              onClick={() => list.fetchNextPage()}
            >
              {list.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </main>

      <BroadcastDetailSheet
        broadcastId={broadcastId ?? null}
        open={Boolean(broadcastId)}
      />
    </div>
  );
}
