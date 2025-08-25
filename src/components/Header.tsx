import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import bobQuestLogo from "@/assets/bobquest-logo.png";
import { Zap, Trophy, Flame, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

export const Header = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  // Mock user data for now
  const userData = {
    name: user?.user_metadata?.display_name || user?.email?.split('@')[0] || "CodeWarrior",
    level: 12,
    xp: 2850,
    xpToNext: 3000,
    streak: 7,
    rank: 156
  };

  const xpProgress = (userData.xp / userData.xpToNext) * 100;

  const handleSignOut = async () => {
    try {
      await signOut();
      toast({
        title: "Signed out successfully",
        description: "Come back soon to continue your coding journey!",
      });
    } catch (error) {
      toast({
        title: "Error signing out",
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <img src={bobQuestLogo} alt="Bob Quest" className="h-10 w-auto" />
            <h1 className="text-2xl font-bold text-neon-green">Bob Quest</h1>
          </div>

          {/* User Stats */}
          <div className="flex items-center gap-6">
            {/* XP Progress */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Level {userData.level}</div>
                <div className="text-xs text-muted-foreground">{userData.xp}/{userData.xpToNext} XP</div>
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
              {userData.streak} day streak
            </Badge>

            {/* Rank */}
            <Badge variant="outline" className="flex items-center gap-1">
              <Trophy className="h-4 w-4 text-cyber-purple" />
              #{userData.rank}
            </Badge>

            {/* Profile */}
            <div className="flex items-center gap-2">
              <Button variant="gaming" size="sm">
                <Zap className="h-4 w-4" />
                {userData.name}
              </Button>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};