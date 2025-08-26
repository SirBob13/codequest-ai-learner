import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Trophy, Medal, Award, Crown } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  level: number;
  xp: number;
  streak: number;
  challengesCompleted: number;
  isCurrentUser?: boolean;
}

interface LeaderboardData {
  leaderboard: LeaderboardEntry[];
  currentUserEntry?: LeaderboardEntry;
  totalUsers: number;
}

export const Leaderboard = () => {
  const { session } = useAuth();
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardData>({
    leaderboard: [],
    totalUsers: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const headers = session?.access_token 
          ? { Authorization: `Bearer ${session.access_token}` }
          : {};

        const { data, error } = await supabase.functions.invoke('leaderboard', {
          headers,
        });

        if (error) throw error;
        setLeaderboardData(data);
      } catch (error) {
        console.error('Error fetching leaderboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();

    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchLeaderboard, 30000);
    return () => clearInterval(interval);
  }, [session]);

  if (loading) {
    return <div>Loading leaderboard...</div>;
  }

  const displayData = [...leaderboardData.leaderboard];
  
  // Add current user entry if they're not in top 100
  if (leaderboardData.currentUserEntry && !displayData.some(entry => entry.isCurrentUser)) {
    // Add separator and current user
    displayData.push(leaderboardData.currentUserEntry);
  }

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Crown className="h-5 w-5 text-yellow-400" />;
      case 2: return <Trophy className="h-5 w-5 text-gray-400" />;
      case 3: return <Medal className="h-5 w-5 text-amber-600" />;
      default: return <Award className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getRankStyles = (rank: number, isCurrentUser?: boolean) => {
    if (isCurrentUser) return "bg-neon-green/10 border-neon-green/30";
    if (rank <= 3) return "bg-cyber-purple/10 border-cyber-purple/30";
    return "bg-card";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-cyber-purple" />
          Global Leaderboard
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {displayData.map((entry) => (
          <div 
            key={entry.rank}
            className={`flex items-center gap-4 p-3 rounded-lg border transition-all ${getRankStyles(entry.rank, entry.isCurrentUser)}`}
          >
            {/* Rank */}
            <div className="flex items-center gap-2 min-w-[60px]">
              {getRankIcon(entry.rank)}
              <span className={`font-bold ${entry.rank <= 3 ? 'text-cyber-purple' : 'text-muted-foreground'}`}>
                #{entry.rank}
              </span>
            </div>

            {/* Avatar */}
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-muted text-xs">
                {entry.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            {/* User Info */}
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className={`font-medium ${entry.isCurrentUser ? 'text-neon-green' : ''}`}>
                  {entry.username}
                </span>
                {entry.isCurrentUser && (
                  <Badge variant="secondary" className="text-xs">You</Badge>
                )}
              </div>
              <div className="text-xs text-muted-foreground">
                Level {entry.level} • {entry.xp.toLocaleString()} XP
              </div>
            </div>

            {/* Streak */}
            <Badge variant="outline" className="text-xs">
              🔥 {entry.streak}
            </Badge>
          </div>
        ))}

        {/* Show gap indicator */}
        {leaderboardData.currentUserEntry && leaderboardData.currentUserEntry.rank > 10 && (
          <div className="text-center py-2">
            <span className="text-xs text-muted-foreground">...</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};