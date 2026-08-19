import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { LandingHero } from "@/components/LandingHero";
import { Header } from "@/components/Header";
import { DashboardStats } from "@/components/DashboardStats";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Leaderboard } from "@/components/Leaderboard";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useCountdown } from "@/hooks/useCountdown";
import { formatCountdown } from "@/lib/format";
import { deriveTaskStatus } from "@/lib/taskStatus";
import { CalendarDays, RefreshCw, CheckCircle2, Inbox } from "lucide-react";

interface DailyChallenge {
  position: number;
  id: string;
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  category: string;
  xp_reward: number;
  time_estimate: string;
  status: string;
}

interface CycleInfo {
  number: number;
  activatedAt: string;
  expiresAt: string;
  serverTime: string;
}

const Index = () => {
  const [showDashboard, setShowDashboard] = useState(false);
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);
  const [cycle, setCycle] = useState<CycleInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, session } = useAuth();

  const fetchDailyChallenges = useCallback(async () => {
    try {
      const headers = session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : {};
      const { data, error } = await supabase.functions.invoke("challenges-today", { headers });

      if (error) throw error;

      setDailyChallenges(data.challenges || []);
      setCycle(data.cycle || null);
      setError(null);
    } catch (err) {
      console.error("Error fetching challenges:", err);
      setError("Failed to load today's challenges");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => {
    if (user && showDashboard) {
      fetchDailyChallenges();
    }
  }, [showDashboard, user, fetchDailyChallenges]);

  // Smooth countdown synchronized with the server clock.
  const { remainingMs } = useCountdown(cycle?.expiresAt, cycle?.serverTime, () => {
    // When the cycle expires, refresh cleanly to load the next set.
    fetchDailyChallenges();
  });

  const handleStartChallenge = (challengeId: string) => {
    navigate(`/challenge/${challengeId}`);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDailyChallenges();
  };

  if (!user) {
    return <LandingHero onEnterDashboard={() => navigate("/auth")} />;
  }

  if (!showDashboard) {
    return <LandingHero onEnterDashboard={() => setShowDashboard(true)} />;
  }

  const completedCount = dailyChallenges.filter((c) => c.status === "completed").length;
  const allCompleted = dailyChallenges.length > 0 && completedCount === dailyChallenges.length;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-background">
        <Header />

        <main className="container mx-auto px-4 py-8">
          <Tabs defaultValue="dashboard" className="space-y-8">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
              <TabsTrigger value="challenges">Challenges</TabsTrigger>
              <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
            </TabsList>

            <TabsContent value="dashboard" className="space-y-8">
              <div>
                <h2 className="text-3xl font-bold text-neon-green mb-2">Welcome back, CodeWarrior!</h2>
                <p className="text-muted-foreground">Ready to level up your coding skills today?</p>
              </div>
              <DashboardStats />
            </TabsContent>

            <TabsContent value="challenges" className="space-y-8">
              {/* Header + daily cycle indicator */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-3xl font-bold text-electric-blue mb-2">Daily Challenges</h2>
                  <p className="text-muted-foreground">
                    Complete challenges to earn XP and climb the leaderboard
                  </p>
                </div>

                {cycle && (
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg border border-border bg-card/60 px-3 py-2 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CalendarDays className="h-4 w-4" />
                        <span>Daily Cycle #{cycle.number}</span>
                      </div>
                      <div className="font-mono text-lg tabular-nums text-neon-green">
                        {formatCountdown(remainingMs)}
                      </div>
                      <div className="text-xs text-muted-foreground">until refresh</div>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={handleRefresh}
                      disabled={refreshing}
                      aria-label="Refresh challenges"
                    >
                      <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                    </Button>
                  </div>
                )}
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="rounded-xl border border-border bg-card p-6 space-y-4">
                      <Skeleton className="h-6 w-2/3" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-5/6" />
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-16" />
                      </div>
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-10 text-center space-y-4">
                  <p className="text-destructive font-medium">{error}</p>
                  <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
                    <RefreshCw className="h-4 w-4" /> Try again
                  </Button>
                </div>
              ) : dailyChallenges.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-10 text-center space-y-3">
                  <Inbox className="h-10 w-10 text-muted-foreground mx-auto" />
                  <p className="text-muted-foreground">No challenges available right now.</p>
                </div>
              ) : (
                <>
                  {allCompleted && (
                    <div className="rounded-xl border border-neon-green/30 bg-neon-green/5 p-4 flex items-center gap-3 animate-card-enter">
                      <CheckCircle2 className="h-6 w-6 text-neon-green" />
                      <div>
                        <p className="font-semibold text-neon-green">All challenges completed! 🎉</p>
                        <p className="text-sm text-muted-foreground">
                          New challenges arrive when the daily cycle refreshes.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {dailyChallenges.map((challenge, index) => (
                      <ChallengeCard
                        key={challenge.id}
                        index={index}
                        challenge={{
                          id: challenge.id,
                          title: challenge.title,
                          description: challenge.description,
                          difficulty: challenge.difficulty,
                          xpReward: challenge.xp_reward,
                          timeEstimate: challenge.time_estimate,
                          category: challenge.category,
                        }}
                        status={deriveTaskStatus({
                          attemptStatus: challenge.status,
                          expiresAt: cycle?.expiresAt,
                        })}
                        onStart={handleStartChallenge}
                      />
                    ))}
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="leaderboard">
              <div className="max-w-2xl mx-auto">
                <div className="mb-8 text-center">
                  <h2 className="text-3xl font-bold text-cyber-purple mb-2">Global Leaderboard</h2>
                  <p className="text-muted-foreground">See how you rank against coders worldwide</p>
                </div>
                <Leaderboard />
              </div>
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </ProtectedRoute>
  );
};

export default Index;
