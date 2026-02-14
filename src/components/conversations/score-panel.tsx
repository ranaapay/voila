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

/** Normalize score to 0-10 scale for consistent color thresholds */
function normalized(score: number, maxScore: number) {
  return maxScore > 0 ? (score / maxScore) * 10 : 0;
}

function scoreColor(n: number) {
  if (n >= 7) return "text-[#6da39e]";
  if (n >= 4) return "text-yellow-500";
  return "text-red-500";
}

function scoreBgColor(n: number) {
  if (n >= 7) return "bg-[#6da39e]/20";
  if (n >= 4) return "bg-yellow-500/20";
  return "bg-red-500/20";
}

function scoreBarColor(n: number) {
  if (n >= 7) return "bg-[#6da39e]/60";
  if (n >= 4) return "bg-yellow-500/60";
  return "bg-red-500/60";
}

function ScoreItem({ score }: { score: Score }) {
  const n = normalized(score.score, score.maxScore);
  const pct = (score.score / score.maxScore) * 100;

  return (
    <div className="rounded-lg bg-white/[0.03] border border-white/[0.04] p-3 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] font-medium text-[#999] tracking-wide uppercase">
          {score.metricName}
        </span>
        <span
          className={cn(
            "text-[13px] font-semibold tabular-nums px-2 py-0.5 rounded-md",
            scoreColor(n),
            scoreBgColor(n),
          )}
        >
          {score.score}<span className="text-[#666] font-normal">/{score.maxScore}</span>
        </span>
      </div>
      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", scoreBarColor(n))}
          style={{ width: `${pct}%` }}
        />
      </div>
      {score.reasoning && (
        <p className="text-[13px] text-[#aaa] leading-relaxed">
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
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#666] border-l-2 border-[#6da39e]/40 pl-2">
              Content Scores
            </p>
            {contentScores.map((score, i) => (
              <ScoreItem key={i} score={score} />
            ))}
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#666] border-l-2 border-[#6da39e]/40 pl-2">
              Voice Scores
            </p>
            {voiceScores.map((score, i) => (
              <ScoreItem key={i} score={score} />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {scores.map((score, i) => (
            <ScoreItem key={i} score={score} />
          ))}
        </div>
      )}
    </div>
  );
}
