import { useState } from "react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";

interface SpacePictureProps {
  name: string;
  photoUrl?: string;
  size: number;
}

/**
 * A group's picture, or yours. A plain image, because it loads only once it is
 * on the screen, and does not blink when the page changes.
 */
const SpacePicture = ({ name, photoUrl, size }: SpacePictureProps) => {
  const [broken, setBroken] = useState<string>();
  return (
    <Avatar size={size}>
      <AvatarFallback seed={name}>
        {[...name].slice(0, 2).join("").toUpperCase()}
      </AvatarFallback>
      {photoUrl && broken !== photoUrl && (
        <img
          src={photoUrl}
          alt=""
          loading="lazy"
          decoding="sync"
          className="absolute inset-0 size-full object-cover"
          onError={() => setBroken(photoUrl)}
        />
      )}
    </Avatar>
  );
};

export default SpacePicture;
