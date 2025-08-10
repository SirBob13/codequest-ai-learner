import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Trophy, Target, Clock, Star, Code, Zap } from "lucide-react";

export const DashboardStats = () => {
  const stats = {
    todaysChallenges: 3,
    totalChallenges: 47,
    completedToday: 2,
    timeSpent: "2h 15m",
    perfectSolutions: 23,
    currentStreak: 7,
    bestStreak: 15,
    weeklyGoal: 5,
    weeklyProgress: 4
  };

  const achievements = [
    { id: 1, name: "Speed Runner", icon: Zap, unlocked: true, description: "Complete 5 challenges in under 30 minutes" },
    { id: 2, name: "Perfect Week", icon: Star, unlocked: true, description: "Perfect solutions for 7 days straight" },
    { id: 3, name: "Code Master", icon: Code, unlocked: false, description: "Reach level 20" },
    { id: 4, name: "Streak Warrior", icon: Trophy, unlocked: false, description: "Maintain a 30-day streak" }
  ];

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
            <div className="text-2xl font-bold text-neon-green">{stats.completedToday}/{stats.todaysChallenges}</div>
            <Progress value={(stats.completedToday / stats.todaysChallenges) * 100} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">Challenges completed</p>
          </CardContent>
        </Card>

        <Card className="glow-blue">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Time Invested</CardTitle>
            <Clock className="h-4 w-4 text-electric-blue" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-electric-blue">{stats.timeSpent}</div>
            <p className="text-xs text-muted-foreground mt-2">Today's coding time</p>
          </CardContent>
        </Card>

        <Card className="glow-purple">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Weekly Goal</CardTitle>
            <Star className="h-4 w-4 text-cyber-purple" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-cyber-purple">{stats.weeklyProgress}/{stats.weeklyGoal}</div>
            <Progress value={(stats.weeklyProgress / stats.weeklyGoal) * 100} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">Days this week</p>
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
              const Icon = achievement.icon;
              return (
                <div 
                  key={achievement.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border ${
                    achievement.unlocked 
                      ? 'bg-card border-neon-green/30' 
                      : 'bg-muted/20 border-muted opacity-60'
                  }`}
                >
                  <div className={`p-2 rounded-full ${
                    achievement.unlocked 
                      ? 'bg-neon-green/20 text-neon-green' 
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">{achievement.name}</h4>
                      {achievement.unlocked && (
                        <Badge variant="secondary" className="text-xs">
                          Unlocked
                        </Badge>
                      )}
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