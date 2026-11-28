import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * PerspectiveFlipCard
 * Uses rounded-2xl border radius and 3D depth with translateZ layers.
 * Desktop: hover to flip. Mobile: press and hold to peek backside, release to flip back.
 */
export function PerspectiveFlipCard({
  className,
  front,
  back,
  h = "h-[430px]",
  w = "w-full",
  onClick,
}) {
  const [flipped, setFlipped] = useState(false);
  const holdTimerRef = useRef(null);
  const longPressedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  const handleTouchStart = () => {
    longPressedRef.current = false;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      setFlipped(true);
    }, 220);
  };

  const handleTouchRelease = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setFlipped(false);
  };

  const handleClick = (e) => {
    if (longPressedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      longPressedRef.current = false;
      return;
    }
    onClick?.(e);
  };

  return (
    <div
      data-flipped={flipped ? "true" : "false"}
      onClick={handleClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchRelease}
      onTouchMove={handleTouchRelease}
      onTouchCancel={handleTouchRelease}
      className={cn("group/p-card [perspective:2000px] cursor-pointer select-none", h, w, className)}
    >
      <div
        className={cn(
          "relative h-full w-full transition-all duration-700 [transform-style:preserve-3d] group-hover/p-card:[transform:rotateY(180deg)] group-data-[flipped=true]/p-card:[transform:rotateY(180deg)]",
          "rounded-2xl"
        )}
      >
        {/* Front Face */}
        <div className="absolute inset-0 size-full rounded-2xl border border-[#e5e7eb] bg-white text-[#111827] shadow-[0_4px_15px_rgba(0,0,0,0.05)] [transform-style:preserve-3d] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] opacity-100 group-hover/p-card:opacity-0 group-data-[flipped=true]/p-card:opacity-0 transition-opacity duration-300 delay-150 group-hover/p-card:pointer-events-none group-data-[flipped=true]/p-card:pointer-events-none">
          <div className="size-full [transform-style:preserve-3d] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] p-3">
            {front}
          </div>
        </div>

        {/* Back Face */}
        <div className="absolute inset-0 size-full rounded-2xl border border-[#e5e7eb] bg-white text-[#111827] shadow-[0_12px_25px_rgba(0,0,0,0.08)] [transform-style:preserve-3d] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] [transform:rotateY(180deg)] opacity-0 group-hover/p-card:opacity-100 group-data-[flipped=true]/p-card:opacity-100 transition-opacity duration-300 delay-150 pointer-events-none group-hover/p-card:pointer-events-auto group-data-[flipped=true]/p-card:pointer-events-auto">
          <div className="size-full [transform-style:preserve-3d] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] p-6 text-center flex flex-col items-center justify-center">
            {back}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PerspectiveFlipCard;
