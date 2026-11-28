import { DELPHI_BUILD } from "../../lib/buildStamp";
import type { OpeningClipId } from "../../lib/openingSequence";

/**
 * When a splash film has finished but its guide box is still open, the held last
 * frame is replaced by a slow loop of four key frames taken from that film. The
 * user's own gesture to the next screen ends it; no extra video is downloaded.
 */
export function GuideFilmLoop({
  clip,
  active,
  leaving = false,
}: {
  clip: OpeningClipId;
  active: boolean;
  leaving?: boolean;
}) {
  if (!active) return null;
  return (
    <div
      className="onyx-guide-keyframes"
      data-keyframes={clip}
      data-leaving={leaving ? "true" : "false"}
      aria-hidden="true"
    >
      {[1, 2, 3, 4].map(i => (
        <div
          key={i}
          className={`onyx-keyframe onyx-keyframe-${i}`}
          style={{ backgroundImage: `url(/voice/keyframes/${clip}-0${i}.webp?v=${DELPHI_BUILD})` }}
        />
      ))}
    </div>
  );
}
