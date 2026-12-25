import { linkOptions, useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ActionSlide, actionTexts, type Wrapped } from "@repo/wrapped";
import { trpc } from "@/utils/trpc";

const NewsSlide = ({ data }: { data: Wrapped }) => {
  const navigate = useNavigate();
  const userId = useSignal(initData.user)?.id ?? 0;
  const { data: news } = trpc.wrapped.getNews.useQuery();
  const { ideas, ideasLine, ...texts } = actionTexts(data).news;

  const chat = { chatId: String(news?.chatId ?? userId) };
  const targets = {
    recurring: linkOptions({ to: "/chat/$chatId/add-expense", params: chat }),
    move: linkOptions({ to: "/chat", search: { selectedTab: "groups" } }),
    category: linkOptions({
      to: "/chat/$chatId/settings/categories",
      params: chat,
    }),
    claude: linkOptions({
      to: "/chat/$chatId/settings/apps",
      params: { chatId: String(userId) },
    }),
  };

  return (
    <ActionSlide {...texts}>
      {!!news?.ideas.length && (
        <>
          <p className="mt-6 text-[15px] font-semibold leading-5">
            {ideasLine}
          </p>
          <ul className="no-scrollbar mt-3 grid min-h-0 gap-2.5 overflow-y-auto">
            {news.ideas.map((idea) => (
              <li key={idea}>
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback.impactOccurred.ifAvailable("light");
                    void navigate(targets[idea]);
                  }}
                  className="bg-[#1c1606]/8 flex w-full items-center gap-3 rounded-2xl p-3.5 text-left active:opacity-70"
                >
                  <span aria-hidden className="text-2xl">
                    {ideas[idea].emoji}
                  </span>
                  <span className="flex-1">
                    <span className="text-body block font-semibold">
                      {ideas[idea].title}
                    </span>
                    <span className="text-callout block text-pretty opacity-75">
                      {ideas[idea].line}
                    </span>
                  </span>
                  <span className="text-callout rounded-full bg-[#1c1606] px-3 py-1 font-semibold text-[#ffe135]">
                    Try
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </ActionSlide>
  );
};

export default NewsSlide;
