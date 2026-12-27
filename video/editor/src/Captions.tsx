import { AbsoluteFill, useCurrentFrame } from "remotion";
import { brand } from "./brand";

// Plain captions, one size, no movement: each group simply appears on the frame it is said.
export const Captions: React.FC<{ groups: { text: string; from: number; to: number }[]; y: number }> = ({ groups, y }) => {
  const frame = useCurrentFrame();
  const now = groups.find((g) => frame >= g.from && frame < g.to);
  if (!now) return null;
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 90,
          width: 900,
          top: y,
          transform: "translateY(-50%)",
          textAlign: "center",
          textWrap: "balance",
          overflowWrap: "anywhere",
          fontSize: brand.captionSize,
          lineHeight: 1.12,
          letterSpacing: "-0.02em",
          color: brand.text,
          WebkitTextStroke: `10px ${brand.ink}`,
          paintOrder: "stroke fill",
        }}
      >
        {now.text}
      </div>
    </AbsoluteFill>
  );
};
