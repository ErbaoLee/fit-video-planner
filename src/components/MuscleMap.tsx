import { muscleLabels, type MuscleId } from "../lib/muscles";

interface MuscleMapProps {
  primary?: string[];
  secondary?: string[];
  compact?: boolean;
}

type Shape = {
  id: MuscleId;
  side: "front" | "back";
  d?: string;
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  transform?: string;
};

const shapes: Shape[] = [
  { id: "shoulders", side: "front", cx: 46, cy: 55, rx: 15, ry: 13 },
  { id: "shoulders", side: "front", cx: 114, cy: 55, rx: 15, ry: 13 },
  { id: "chest", side: "front", d: "M58 63 C61 54 73 50 80 60 C87 50 99 54 102 63 L99 88 C91 86 86 82 80 75 C74 82 69 86 61 88 Z" },
  { id: "abs", side: "front", d: "M68 89 L92 89 L98 132 C91 139 70 139 62 132 Z" },
  { id: "biceps", side: "front", cx: 41, cy: 91, rx: 9, ry: 26, transform: "rotate(8 41 91)" },
  { id: "biceps", side: "front", cx: 119, cy: 91, rx: 9, ry: 26, transform: "rotate(-8 119 91)" },
  { id: "quads", side: "front", d: "M61 141 C70 136 77 139 78 152 L75 205 C66 206 58 197 57 184 Z" },
  { id: "quads", side: "front", d: "M99 141 C90 136 83 139 82 152 L85 205 C94 206 102 197 103 184 Z" },
  { id: "calves", side: "front", d: "M58 210 C66 207 73 210 73 226 L69 261 C60 259 56 248 57 234 Z" },
  { id: "calves", side: "front", d: "M102 210 C94 207 87 210 87 226 L91 261 C100 259 104 248 103 234 Z" },
  { id: "shoulders", side: "back", cx: 46, cy: 55, rx: 15, ry: 13 },
  { id: "shoulders", side: "back", cx: 114, cy: 55, rx: 15, ry: 13 },
  { id: "lats", side: "back", d: "M56 66 C68 58 92 58 104 66 L99 113 C88 106 72 106 61 113 Z" },
  { id: "lower_back", side: "back", d: "M65 112 C74 107 86 107 95 112 L98 136 C88 142 72 142 62 136 Z" },
  { id: "triceps", side: "back", cx: 40, cy: 93, rx: 9, ry: 28, transform: "rotate(8 40 93)" },
  { id: "triceps", side: "back", cx: 120, cy: 93, rx: 9, ry: 28, transform: "rotate(-8 120 93)" },
  { id: "glutes", side: "back", d: "M60 139 C70 133 77 136 80 146 C83 136 90 133 100 139 L98 165 C88 174 72 174 62 165 Z" },
  { id: "hamstrings", side: "back", d: "M61 166 C70 160 77 164 78 178 L74 206 C65 205 58 196 58 184 Z" },
  { id: "hamstrings", side: "back", d: "M99 166 C90 160 83 164 82 178 L86 206 C95 205 102 196 102 184 Z" },
  { id: "calves", side: "back", d: "M58 211 C66 207 73 211 73 228 L68 262 C60 259 56 248 57 234 Z" },
  { id: "calves", side: "back", d: "M102 211 C94 207 87 211 87 228 L92 262 C100 259 104 248 103 234 Z" }
];

function bodyBase(side: "front" | "back") {
  return (
    <>
      <circle cx="80" cy="25" r="18" />
      <path d="M54 50 C65 42 95 42 106 50 L101 139 C95 153 65 153 59 139 Z" />
      <path d="M50 68 C39 83 34 116 35 132 C43 133 48 127 49 116 L56 76 Z" />
      <path d="M110 68 C121 83 126 116 125 132 C117 133 112 127 111 116 L104 76 Z" />
      <path d="M62 146 L76 146 L73 263 L58 263 Z" />
      <path d="M84 146 L98 146 L102 263 L87 263 Z" />
      {side === "back" ? <path d="M78 46 L82 46 L86 138 L74 138 Z" className="body-spine" /> : null}
    </>
  );
}

function Figure({ side, primary, secondary }: { side: "front" | "back"; primary: Set<string>; secondary: Set<string> }) {
  return (
    <svg viewBox="0 0 160 285" className="muscle-figure" role="img" aria-label={side === "front" ? "正面肌肉图" : "背面肌肉图"}>
      <g className="body-base">{bodyBase(side)}</g>
      <g>
        {shapes
          .filter((shape) => shape.side === side)
          .map((shape, index) => {
            const className = primary.has(shape.id) ? "muscle-hot" : secondary.has(shape.id) ? "muscle-warm" : "muscle-neutral";
            const title = muscleLabels[shape.id];
            if (shape.d) {
              return (
                <path key={`${shape.id}-${index}`} d={shape.d} className={className}>
                  <title>{title}</title>
                </path>
              );
            }
            return (
              <ellipse
                key={`${shape.id}-${index}`}
                cx={shape.cx}
                cy={shape.cy}
                rx={shape.rx}
                ry={shape.ry}
                transform={shape.transform}
                className={className}
              >
                <title>{title}</title>
              </ellipse>
            );
          })}
      </g>
    </svg>
  );
}

export function MuscleMap({ primary = [], secondary = [], compact = false }: MuscleMapProps) {
  const primarySet = new Set(primary);
  const secondarySet = new Set(secondary.filter((id) => !primarySet.has(id)));
  return (
    <div className={`muscle-map ${compact ? "muscle-map-compact" : ""}`}>
      <Figure side="front" primary={primarySet} secondary={secondarySet} />
      <Figure side="back" primary={primarySet} secondary={secondarySet} />
    </div>
  );
}
