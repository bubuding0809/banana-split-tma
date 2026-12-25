import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ChevronRight } from "lucide-react";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerTitle,
} from "@repo/ui/components/banner";
import { trpc } from "@/utils/trpc";

/** Only there in December and January, for people who have one. */
const WrappedLink = () => {
  const { data } = trpc.wrapped.getStatus.useQuery(undefined, {
    staleTime: Infinity,
  });
  if (!data?.available) return null;

  return (
    <Link
      to="/wrapped"
      search={{ title: "" }}
      onClick={() => hapticFeedback.impactOccurred.ifAvailable("light")}
      className="rounded-card mx-4 mb-4 block bg-[#ffe135] text-[#1c1606] active:opacity-80"
    >
      <Banner className="items-center pr-4">
        <span aria-hidden className="text-3xl">
          🍌
        </span>
        <BannerContent>
          <BannerTitle>Your {data.year} Wrapped</BannerTitle>
          <BannerDescription className="text-[#1c1606]/75">
            One year, itemised
          </BannerDescription>
        </BannerContent>
        <ChevronRight className="text-[#1c1606]!" />
      </Banner>
    </Link>
  );
};

export default WrappedLink;
