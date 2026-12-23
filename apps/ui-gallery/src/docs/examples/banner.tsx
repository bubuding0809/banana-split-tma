import { useState } from "react";
import { BellIcon } from "lucide-react";
import {
  Banner,
  BannerClose,
  BannerContent,
  BannerDescription,
  BannerTitle,
} from "@repo/ui/components/banner";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <Section>
      <SectionContent>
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
      </SectionContent>
    </Section>
  );
}
