import { fitTextOnNLines } from "@remotion/layout-utils";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { brand } from "../brand";
import type { Zone } from "../Reel";

// Starter graphics. Make new ones for each video and register them at the bottom.
// Every graphic gets the space it may use (zone), measured to stay off the face and inside the 4:5 preview.
export type GraphicProps = { zone: Zone; full: boolean; frames: number; [key: string]: unknown };

const useEnterExit = (frames: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 170, mass: 0.7 } });
  const exit = interpolate(frame, [frames - 7, frames - 1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  return { frame, enter, exit };
};

const Box: React.FC<React.PropsWithChildren<{ zone: Zone; style?: React.CSSProperties }>> = ({ zone, style, children }) => (
  <div
    style={{
      position: "absolute",
      left: zone.x,
      top: zone.y,
      width: zone.w,
      height: zone.h,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      ...style,
    }}
  >
    {children}
  </div>
);

const fit = (text: string, zone: Zone, maxFontSize: number, maxLines = 2) => {
  const fitted = fitTextOnNLines({
    text,
    maxLines,
    maxBoxWidth: zone.w * 0.96,
    fontFamily: brand.font.family,
    fontWeight: brand.font.weight,
    letterSpacing: "-0.03em",
    maxFontSize,
  });
  // Also make sure the lines fit the height of the zone.
  return { lines: fitted.lines, fontSize: Math.min(fitted.fontSize, zone.h / (fitted.lines.length * 1.1)) };
};

/** { type: "title", text } */
const Title: React.FC<GraphicProps> = ({ zone, frames, text, full }) => {
  const { enter, exit } = useEnterExit(frames);
  const { lines, fontSize } = fit(String(text), zone, full ? 170 : brand.titleSize, full ? 4 : 2);
  return (
    <AbsoluteFill style={{ background: full ? brand.accent : undefined, opacity: full ? exit : 1 }}>
      <Box zone={zone} style={{ opacity: Math.min(enter * 2, 1) * exit, transform: `translateY(${(1 - enter) * 36}px)` }}>
        {lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontSize,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
              whiteSpace: "nowrap",
              color: full ? brand.ink : brand.text,
              WebkitTextStroke: full ? undefined : `12px ${brand.ink}`,
              paintOrder: "stroke fill",
            }}
          >
            {line}
          </div>
        ))}
      </Box>
    </AbsoluteFill>
  );
};

/** { type: "stat", value: 10000, prefix, suffix, label } counts up to the number */
const Stat: React.FC<GraphicProps> = ({ zone, frames, full, value, prefix = "", suffix = "", label = "" }) => {
  const { frame, enter, exit } = useEnterExit(frames);
  const target = Number(value);
  const decimals = (String(value).split(".")[1] ?? "").length;
  const count = interpolate(frame, [2, 22], [0, target], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const show = (n: number) => `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  const inner = { ...zone, w: zone.w - 96, h: full ? 420 : zone.h * 0.5 };
  const big = fit(show(target), inner, full ? 300 : 190, 1).fontSize;
  const small = label ? fit(String(label), { ...inner, h: full ? 200 : zone.h * 0.3 }, full ? 72 : 52, 2) : null;
  return (
    <AbsoluteFill style={{ background: full ? brand.accent : undefined, opacity: full ? exit : 1 }}>
      <Box
        zone={zone}
        style={{
          background: full ? undefined : brand.card,
          borderRadius: 36,
          color: brand.ink,
          opacity: Math.min(enter * 2, 1) * exit,
          transform: `scale(${0.92 + enter * 0.08})`,
        }}
      >
        <div style={{ fontSize: big, lineHeight: 1.05, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{show(count)}</div>
        {small?.lines.map((l, i) => (
          <div key={i} style={{ fontSize: small.fontSize, lineHeight: 1.15, letterSpacing: "-0.02em" }}>
            {l}
          </div>
        ))}
      </Box>
    </AbsoluteFill>
  );
};

/** { type: "image", file: "images/chart.png" } */
const Picture: React.FC<GraphicProps> = ({ zone, frames, full, file }) => {
  const { frame, enter, exit } = useEnterExit(frames);
  return (
    <AbsoluteFill style={{ background: full ? brand.ink : undefined, opacity: full ? exit : 1 }}>
      <Box zone={zone} style={{ opacity: Math.min(enter * 2, 1) * exit, transform: `translateY(${(1 - enter) * 40}px)` }}>
        <Img
          src={staticFile(String(file))}
          style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 28, transform: `scale(${1 - 0.03 * (1 - frame / frames)})` }}
        />
      </Box>
    </AbsoluteFill>
  );
};

export const graphics: Record<string, React.FC<GraphicProps>> = { title: Title, stat: Stat, image: Picture };
