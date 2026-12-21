/**
 * The header mark: the textured soccer ball, the same image as the favicon. A white ball with black
 * patches and a thin white rim, so it reads on light and dark. 512px PNG served as-is so it stays sharp
 * at 3x. Phones 36px, tablets 40px, desktop 44px.
 */
import Image from "next/image";

export function BallMark() {
  return (
    <Image
      src="/soccer-ball.png"
      alt=""
      width={512}
      height={512}
      preload
      unoptimized
      className="h-9 w-9 shrink-0 md:h-10 md:w-10 lg:h-11 lg:w-11"
    />
  );
}

/** Header mark: the shark-and-ball mascot (public/mascot.png, 355x400). BallMark above stays for the favicon-style ball. */
export function MascotMark() {
  return (
    <Image
      src="/mascot.png"
      alt=""
      width={355}
      height={400}
      preload
      unoptimized
      className="h-10 w-auto shrink-0 md:h-11 lg:h-12"
    />
  );
}
