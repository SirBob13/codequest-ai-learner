import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LandingHero } from "@/components/LandingHero";
import { Header } from "@/components/Header";
import { DashboardStats } from "@/components/DashboardStats";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Leaderboard } from "@/components/Leaderboard";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface DailyChallenge {
  position: number;
  challenges: {
    id: string;
    title: string;
    description: string;
    difficulty: "Easy" | "Medium" | "Hard";
    category: string;
    xp_reward: number;
    time_estimate: string;
  };
}

const Index = () => {
  const [showDashboard, setShowDashboard] = useState(false);
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (user && showDashboard) {
      fetchDailyChallenges();
    }
  }, [showDashboard, user]);

  const fetchDailyChallenges = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('challenges-today');
      
      if (error) throw error;
      
      setDailyChallenges(data.challenges || []);
    } catch (error) {
      console.error('Error fetching challenges:', error);
      toast({
        title: "Error",
        description: "Failed to load today's challenges",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartChallenge = (challengeId: string) => {
    navigate(`/challenge/${challengeId}`);
  };

  // Check if challenge is completed
  const getChallengeStatus = async (challengeId: string) => {
    if (!user) return { completed: false, canAttempt: true };
    
    const { data } = await supabase
      .from('user_challenge_attempts')
      .select('status')
      .eq('user_id', user.id)
      .eq('challenge_id', challengeId)
      .single();
    
    return {
      completed: data?.status === 'completed',
      canAttempt: !data || data.status !== 'completed'
    };
  };

  if (!user) {
    return <LandingHero onEnterDashboard={() => navigate('/auth')} />;
  }

  if (!showDashboard) {
    return <LandingHero onEnterDashboard={() => setShowDashboard(true)} />;
  }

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
              <div>
                <h2 className="text-3xl font-bold text-electric-blue mb-2">Today's Challenges</h2>
                <p className="text-muted-foreground">Complete challenges to earn XP and climb the leaderboard</p>
              </div>
              {loading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-neon-green mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading today's challenges...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {dailyChallenges.map((assignment) => (
                    <ChallengeCard 
                      key={assignment.challenges.id}
                      challenge={{
                        id: assignment.challenges.id,
                        title: assignment.challenges.title,
                        description: assignment.challenges.description,
                        difficulty: assignment.challenges.difficulty,
                        xpReward: assignment.challenges.xp_reward,
                        timeEstimate: assignment.challenges.time_estimate,
                        category: assignment.challenges.category,
                        completed: false,
                        locked: false
                      }}
                      onStart={handleStartChallenge}
                    />
                  ))}
                </div>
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
