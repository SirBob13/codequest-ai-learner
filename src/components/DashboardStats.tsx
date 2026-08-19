import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Trophy, Target, Star, Code, Zap, Flame } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

interface DashboardStatsData {
  todaysProgress: {
    completed: number;
    total: number;
    percentage: number;
  };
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
  totalChallengesCompleted: number;
  achievements: Array<{ id: string; name: string; description: string; icon: string; unlockedAt: string }>;
}

export const DashboardStats = () => {
  const { session } = useAuth();
  const [stats, setStats] = useState<DashboardStatsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      if (!session?.access_token) return;
      
      try {
        const { data, error } = await supabase.functions.invoke('dashboard-stats', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (error) throw error;
        setStats(data);
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
    const refresh = () => fetchStats();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer); };
  }, [session]);

  if (loading || !stats) {
    return <div>Loading dashboard stats...</div>;
  }

  const icons = { trophy: Trophy, target: Target, star: Star, code: Code, zap: Zap, flame: Flame };
  const achievements = stats.achievements || [];

  return (
    <div className="space-y-6">
      {/* Daily Progress */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glow-green">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Progress</CardTitle>
            <Target className="h-4 w-4 text-neon-green" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-neon-green">{stats.todaysProgress.completed}/{stats.todaysProgress.total}</div>
            <Progress value={stats.todaysProgress.percentage} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">Challenges completed</p>
          </CardContent>
        </Card>

        <Card className="glow-blue">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Level</CardTitle>
            <Star className="h-4 w-4 text-electric-blue" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-electric-blue">Level {stats.level.current}</div>
            <Progress value={stats.level.xpProgressPercentage} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">{stats.level.xpProgress}/{stats.level.xpNeeded} XP to next level</p>
          </CardContent>
        </Card>

        <Card className="glow-purple">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Streak</CardTitle>
            <Trophy className="h-4 w-4 text-cyber-purple" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-cyber-purple">{stats.streak.current} days</div>
            <p className="text-xs text-muted-foreground mt-2">Best: {stats.streak.best} days</p>
          </CardContent>
        </Card>
      </div>

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-cyber-purple" />
            Recent Achievements
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {achievements.map((achievement) => {
              const Icon = icons[achievement.icon as keyof typeof icons] || Trophy;
              return (
                <div 
                  key={achievement.id}
                  className="flex items-center gap-3 p-3 rounded-lg border bg-card border-neon-green/30 animate-card-enter"
                >
                  <div className={`p-2 rounded-full ${
                    'bg-neon-green/20 text-neon-green'
                  }`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">{achievement.name}</h4>
                      <Badge variant="secondary" className="text-xs">Unlocked</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{achievement.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};