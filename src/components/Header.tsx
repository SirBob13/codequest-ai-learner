import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import codeQuestLogo from "@/assets/codequest-logo.png";
import { Zap, Trophy, Flame } from "lucide-react";

export const Header = () => {
  // Mock user data
  const user = {
    name: "CodeWarrior",
    level: 12,
    xp: 2850,
    xpToNext: 3000,
    streak: 7,
    rank: 156
  };

  const xpProgress = (user.xp / user.xpToNext) * 100;

  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <img src={codeQuestLogo} alt="CodeQuest" className="h-10 w-auto" />
            <h1 className="text-2xl font-bold text-neon-green">CodeQuest</h1>
          </div>

          {/* User Stats */}
          <div className="flex items-center gap-6">
            {/* XP Progress */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Level {user.level}</div>
                <div className="text-xs text-muted-foreground">{user.xp}/{user.xpToNext} XP</div>
              </div>
              <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full gradient-success transition-all duration-500"
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
            </div>

            {/* Streak */}
            <Badge variant="secondary" className="flex items-center gap-1 glow-blue">
              <Flame className="h-4 w-4 text-warning-orange" />
              {user.streak} day streak
            </Badge>

            {/* Rank */}
            <Badge variant="outline" className="flex items-center gap-1">
              <Trophy className="h-4 w-4 text-cyber-purple" />
              #{user.rank}
            </Badge>

            {/* Profile */}
            <Button variant="gaming" size="sm">
              <Zap className="h-4 w-4" />
              {user.name}
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};