import { cn } from "@/lib/utils";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { SectionHeading } from "@/components/hardware/section-heading";

interface Score {
  metricName: string;
  score: number;
  reasoning: string | null;
  maxScore: number;
  category?: "content" | "voice";
}

interface ScorePanelProps {
  overallScore: number | null;
  passFail: boolean | null;
  scores: Score[];
}

function scoreColor(score: number) {
  if (score >= 7) return "text-green-500";
  if (score >= 4) return "text-yellow-500";
  return "text-red-500";
}

function ScoreItem({ score }: { score: Score }) {
  return (
    <div className="space-y-1.5">
      <div className="lcd-strip">
        <span className="lcd-strip-label">{score.metricName}</span>
        <span className={cn("font-semibold tabular-nums", scoreColor(score.score))}>
          {score.score}
          <span className="text-[#555] font-normal"> / {score.maxScore}</span>
        </span>
      </div>
      {score.reasoning && (
        <p className="text-[11px] text-[#555] leading-relaxed px-2.5">
          {score.reasoning}
        </p>
      )}
    </div>
  );
}

export function ScorePanel({ passFail, scores }: ScorePanelProps) {
  const hasCategories = scores.some((s) => s.category);
  const contentScores = scores.filter((s) => s.category !== "voice");
  const voiceScores = scores.filter((s) => s.category === "voice");

  return (
    <div className="glass-bezel space-y-5">
      <div className="flex items-center justify-between">
        <SectionHeading className="!mb-0">Evaluation Readout</SectionHeading>
        {passFail !== null && (
          <LedIndicator
            status={passFail ? "completed" : "failed"}
            label={passFail ? "PASS" : "FAIL"}
          />
        )}
      </div>

      {hasCategories && voiceScores.length > 0 ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#666] border-l-2 border-[#6da39e]/40 pl-2">
              Content Scores
            </p>
            {contentScores.map((score, i) => (
              <ScoreItem key={i} score={score} />
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#666] border-l-2 border-[#6da39e]/40 pl-2">
              Voice Scores
            </p>
            {voiceScores.map((score, i) => (
              <ScoreItem key={i} score={score} />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {scores.map((score, i) => (
            <ScoreItem key={i} score={score} />
          ))}
        </div>
      )}
    </div>
  );
}
