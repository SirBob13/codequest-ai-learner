import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Play, Clock, Star, CheckCircle, Lock } from "lucide-react";
import { useChallengeStatus } from "@/hooks/useChallengeStatus";

interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  xpReward: number;
  timeEstimate: string;
  category: string;
  completed: boolean;
  locked: boolean;
  progress?: number;
}

interface ChallengeCardProps {
  challenge: Challenge;
  onStart: (challengeId: string) => void;
}

export const ChallengeCard = ({ challenge, onStart }: ChallengeCardProps) => {
  const { completed, canAttempt, loading } = useChallengeStatus(challenge.id);
  
  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Easy": return "text-neon-green border-neon-green/30 bg-neon-green/10";
      case "Medium": return "text-warning-orange border-warning-orange/30 bg-warning-orange/10";
      case "Hard": return "text-destructive border-destructive/30 bg-destructive/10";
      default: return "text-muted-foreground";
    }
  };

  if (challenge.locked) {
    return (
      <Card className="opacity-60 border-muted">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Lock className="h-5 w-5 text-muted-foreground" />
              {challenge.title}
            </CardTitle>
            <Badge variant="outline" className="text-muted-foreground">
              Locked
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Complete previous challenges to unlock
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`hover:glow-green transition-all duration-300 ${completed ? 'border-neon-green/50' : ''}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            {completed && <CheckCircle className="h-5 w-5 text-neon-green" />}
            {challenge.title}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge className={getDifficultyColor(challenge.difficulty)}>
              {challenge.difficulty}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {challenge.description}
        </p>
        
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

        {challenge.progress !== undefined && challenge.progress > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Progress</span>
              <span>{challenge.progress}%</span>
            </div>
            <Progress value={challenge.progress} />
          </div>
        )}

        <Button 
          onClick={() => onStart(challenge.id)}
          className="w-full"
          variant={completed ? "secondary" : "quest"}
          disabled={challenge.locked || loading}
        >
          <Play className="h-4 w-4" />
          {loading ? "Loading..." : completed ? "Review Solution" : challenge.progress ? "Continue" : "Start Challenge"}
        </Button>
      </CardContent>
    </Card>
  );
};