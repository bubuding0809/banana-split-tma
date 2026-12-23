import { useState } from "react";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Tile, TileGrid, TileMedia, TileTitle } from "@repo/ui/components/tile";

const CATEGORIES = { Food: "🍜", Transport: "🚕", Stay: "🏨", Fun: "🎟️" };

export default function Example() {
  const [picked, setPicked] = useState("Food");
  return (
    <Section>
      <SectionContent>
        <TileGrid>
          {Object.entries(CATEGORIES).map(([name, emoji]) => (
            <Tile
              key={name}
              selected={picked === name}
              render={
                <button
                  type="button"
                  aria-pressed={picked === name}
                  onClick={() => setPicked(name)}
                />
              }
            >
              <TileMedia>{emoji}</TileMedia>
              <TileTitle>{name}</TileTitle>
            </Tile>
          ))}
        </TileGrid>
      </SectionContent>
    </Section>
  );
}
