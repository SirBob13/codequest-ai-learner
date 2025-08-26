import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import bobQuestLogo from "@/assets/bobquest-logo.png";
import { Zap, Trophy, Flame, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface UserStats {
  level: {
    current: number;
    xpProgress: number;
    xpNeeded: number;
    xpProgressPercentage: number;
    totalXP: number;
  };
  streak: {
    current: number;
    best: number;
  };
}

export const Header = () => {
  const { user, session, signOut } = useAuth();
  const { toast } = useToast();
  const [userStats, setUserStats] = useState<UserStats | null>(null);

  useEffect(() => {
    const fetchUserStats = async () => {
      if (!session?.access_token) return;
      
      try {
        const { data, error } = await supabase.functions.invoke('dashboard-stats', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (error) throw error;
        setUserStats(data);
      } catch (error) {
        console.error('Error fetching user stats:', error);
      }
    };

    fetchUserStats();
  }, [session]);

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
          {userStats && (
            <div className="flex items-center gap-6">
              {/* Level and XP Progress */}
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-sm text-muted-foreground">Level {userStats.level.current}</div>
                  <div className="text-xs text-muted-foreground">
                    {userStats.level.xpProgress}/{userStats.level.xpNeeded} XP
                  </div>
                </div>
                <div className="w-24">
                  <Progress 
                    value={userStats.level.xpProgressPercentage} 
                    className="h-2"
                  />
                </div>
              </div>

              {/* Streak */}
              <Badge variant="secondary" className="flex items-center gap-1 glow-blue">
                <Flame className="h-4 w-4 text-warning-orange" />
                {userStats.streak.current} day streak
              </Badge>

              {/* Profile */}
              <div className="flex items-center gap-2">
                <Button variant="gaming" size="sm">
                  <Zap className="h-4 w-4" />
                  {user?.email?.split('@')[0] || "User"}
                </Button>
                <Button variant="outline" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};