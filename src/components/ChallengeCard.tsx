import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Clock, Star, CheckCircle2, Lock, RotateCw, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { TASK_STATUS_META, type TaskStatus } from "@/lib/taskStatus";

interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  xpReward: number;
  timeEstimate: string;
  category: string;
}

interface ChallengeCardProps {
  challenge: Challenge;
  status: TaskStatus;
  onStart: (challengeId: string) => void;
  /** 0-based entrance stagger index, for a subtle card entrance animation. */
  index?: number;
}

const difficultyColors: Record<string, string> = {
  Easy: "text-neon-green border-neon-green/30 bg-neon-green/10",
  Medium: "text-warning-orange border-warning-orange/30 bg-warning-orange/10",
  Hard: "text-destructive border-destructive/30 bg-destructive/10",
};

export const ChallengeCard = ({ challenge, status, onStart, index = 0 }: ChallengeCardProps) => {
  const meta = TASK_STATUS_META[status];
  const isCompleted = status === "completed";
  const isExpired = status === "expired";
  const isInProgress = status === "in_progress";
  const disabled = isCompleted || isExpired;

  return (
    <Card
      className={cn(
        "group animate-card-enter overflow-hidden transition-all duration-300 ease-out",
        "hover:-translate-y-1 hover:shadow-lg hover:shadow-neon-green/10",
        isCompleted && "border-neon-green/60 bg-gradient-to-br from-neon-green/[0.06] to-transparent",
        isExpired && "border-dashed opacity-60",
      )}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-lg flex items-center gap-2">
            {isCompleted && (
              <span className="animate-pop">
                <CheckCircle2 className="h-5 w-5 text-neon-green" />
              </span>
            )}
            {isExpired && <Lock className="h-5 w-5 text-muted-foreground" />}
            <span className={cn(isExpired && "line-through decoration-muted-foreground/50")}>
              {challenge.title}
            </span>
          </CardTitle>
          <Badge className={cn("shrink-0", difficultyColors[challenge.difficulty])}>
            {challenge.difficulty}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground line-clamp-2">{challenge.description}</p>

        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Star className="h-4 w-4 text-cyber-purple" />
              <span className="text-cyber-purple font-medium">{challenge.xpReward} XP</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>{challenge.timeEstimate}</span>
            </div>
          </div>
          <Badge variant="outline">{challenge.category}</Badge>
        </div>

        {/* State badge + action */}
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
              isCompleted && "bg-neon-green/15 text-neon-green",
              isInProgress && "bg-electric-blue/15 text-electric-blue",
              status === "available" && "bg-muted/40 text-muted-foreground",
              isExpired && "bg-muted/40 text-muted-foreground",
            )}
          >
            {isCompleted && <Check className="h-3 w-3" />}
            {isInProgress && <RotateCw className="h-3 w-3 animate-spin [animation-duration:3s]" />}
            {meta.label}
          </span>
        </div>

        <Button
          onClick={() => onStart(challenge.id)}
          className="w-full active:scale-[0.97]"
          variant={isCompleted ? "secondary" : isExpired ? "outline" : "quest"}
          disabled={disabled}
        >
          {isCompleted ? (
            <>
              <Check className="h-4 w-4" /> Completed
            </>
          ) : isExpired ? (
            <>
              <Lock className="h-4 w-4" /> Expired
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> {meta.actionLabel}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};
