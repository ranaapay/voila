import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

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

function ScoreItem({ score }: { score: Score }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium">{score.metricName}</span>
        <Badge
          variant={
            score.score >= 7
              ? "default"
              : score.score >= 4
                ? "secondary"
                : "destructive"
          }
        >
          {score.score} / {score.maxScore}
        </Badge>
      </div>
      {score.reasoning && (
        <p className="text-sm text-muted-foreground">{score.reasoning}</p>
      )}
    </div>
  );
}

export function ScorePanel({ overallScore, passFail, scores }: ScorePanelProps) {
  const hasCategories = scores.some((s) => s.category);
  const contentScores = scores.filter((s) => s.category !== "voice");
  const voiceScores = scores.filter((s) => s.category === "voice");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Evaluation Results</span>
          {passFail !== null && (
            <Badge variant={passFail ? "default" : "destructive"}>
              {passFail ? "PASS" : "FAIL"}
            </Badge>
          )}
        </CardTitle>
        {overallScore !== null && (
          <CardDescription className="text-lg font-bold">
            Overall: {overallScore.toFixed(1)} / 10
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {hasCategories && voiceScores.length > 0 ? (
          <>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Content Scores
            </p>
            {contentScores.map((score, i) => (
              <div key={i}>
                {i > 0 && <Separator className="mb-4" />}
                <ScoreItem score={score} />
              </div>
            ))}

            <Separator />

            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Voice Scores
            </p>
            {voiceScores.map((score, i) => (
              <div key={i}>
                {i > 0 && <Separator className="mb-4" />}
                <ScoreItem score={score} />
              </div>
            ))}
          </>
        ) : (
          scores.map((score, i) => (
            <div key={i}>
              {i > 0 && <Separator className="mb-4" />}
              <ScoreItem score={score} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
