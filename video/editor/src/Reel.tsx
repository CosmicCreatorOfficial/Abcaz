import { loadFont } from "@remotion/fonts";
import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Html5Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
} from "remotion";
import { brand } from "./brand";
import { Captions } from "./Captions";
import { graphics } from "./graphics";
import { captionGroups, resolve, type Edit, type Word } from "./timeline.mjs";

export type Zone = { x: number; y: number; w: number; h: number };
type Data = {
  edit: Edit;
  words: Word[];
  cut: { frames: number };
  measure: { captionY: number; zones: { top: Zone | null; bottom: Zone | null } };
  levels: { music: number; sounds: number[] };
};
export type ReelProps = { name: string; draft?: boolean; data?: Data };

const gain = (db: number) => Math.pow(10, db / 20);

const Music: React.FC<{ file: string; startAt: number; volume: number }> = ({ file, startAt, volume }) => {
  const { durationInFrames, fps } = useVideoConfig();
  return (
    <Html5Audio
      loop
      src={staticFile(file)}
      trimBefore={Math.round(startAt * fps)}
      loopVolumeCurveBehavior="extend"
      volume={(f) =>
        volume * interpolate(f, [0, 8, durationInFrames - 24, durationInFrames - 1], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      }
    />
  );
};

export const Reel: React.FC<ReelProps> = ({ name, draft, data }) => {
  // Text is measured to fit its space, so nothing draws until the font is ready.
  const [ready, setReady] = useState(false);
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading the brand font"));
  useEffect(() => {
    loadFont({ family: brand.font.family, url: staticFile(brand.font.file), weight: String(brand.font.weight) })
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch(cancelRender);
  }, [handle, continueRender, cancelRender]);
  const frame = useCurrentFrame();

  if (!data) return <AbsoluteFill style={{ background: "#ddd", alignItems: "center", justifyContent: "center", fontSize: 48 }}>Set the name prop to an edit</AbsoluteFill>;
  if (!ready) return null;

  const { edit, words, cut, measure, levels } = data;
  const { sections, sounds } = resolve(edit, words, cut.frames);
  const all = sections.flatMap((s) => s.graphics);
  // A full-screen or lower graphic takes the captions' space: they wait until it has gone.
  const covered = all.some((g) => g.zone !== "top" && frame >= g.from && frame < g.to);

  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: brand.font.family, fontWeight: brand.font.weight }}>
      <OffthreadVideo src={staticFile(`edits/${name}/${draft ? "draft" : "cut"}.mp4`)} style={{ width: "100%", height: "100%" }} />
      {all.map((g, i) => {
        const Graphic = graphics[g.type];
        if (!Graphic) throw new Error(`No graphic called "${g.type}". Add it in src/graphics/index.tsx.`);
        const zone = g.zone === "full" ? { x: 90, y: 285, w: 900, h: 1350 } : measure.zones[g.zone];
        if (!zone) throw new Error(`"${g.type}" at "${g.say}": there is no free space in the ${g.zone} zone of this shot. Use another zone.`);
        return (
          <Sequence key={i} from={g.from} durationInFrames={g.to - g.from} name={`${g.type}: ${g.say}`}>
            <Graphic {...g} zone={zone} full={g.zone === "full"} frames={g.to - g.from} />
          </Sequence>
        );
      })}
      {edit.captions !== false && !covered ? <Captions groups={captionGroups(words, cut.frames)} y={measure.captionY} /> : null}
      {edit.music ? <Music file={edit.music.file} startAt={edit.music.startAt ?? 0} volume={gain(levels.music)} /> : null}
      {sounds.map((s, i) => (
        <Sequence key={i} from={s.from} name={s.file}>
          <Html5Audio src={staticFile(s.file)} volume={gain(levels.sounds[i])} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
