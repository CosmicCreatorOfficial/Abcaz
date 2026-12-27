import { Composition, staticFile } from "remotion";
import { Reel, type ReelProps } from "./Reel";

const load = async (name: string, file: string) => {
  const res = await fetch(staticFile(`edits/${name}/${file}`));
  if (!res.ok) throw new Error(`Missing public/edits/${name}/${file}`);
  return res.json();
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Reel"
    component={Reel}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={30}
    defaultProps={{ name: "" } as ReelProps}
    calculateMetadata={async ({ props }) => {
      if (!props.name) return {};
      const [edit, words, cut, measure, levels] = await Promise.all(
        ["edit.json", "words.json", "cut.json", "measure.json", "levels.json"].map((f) => load(props.name, f)),
      );
      return { durationInFrames: cut.frames, props: { ...props, data: { edit, words, cut, measure, levels } } };
    }}
  />
);
