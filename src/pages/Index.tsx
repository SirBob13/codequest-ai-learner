import { useState } from "react";
import { LandingHero } from "@/components/LandingHero";
import { Header } from "@/components/Header";
import { DashboardStats } from "@/components/DashboardStats";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Leaderboard } from "@/components/Leaderboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const Index = () => {
  const [showDashboard, setShowDashboard] = useState(false);

  // Mock challenges data
  const challenges = [
    {
      id: 1,
      title: "Two Sum",
      description: "Find two numbers in an array that add up to a target sum",
      difficulty: "Easy" as const,
      xpReward: 100,
      timeEstimate: "15 min",
      category: "Arrays",
      completed: true,
      locked: false
    },
    {
      id: 2,
      title: "Reverse Linked List",
      description: "Reverse a singly linked list iteratively and recursively",
      difficulty: "Medium" as const,
      xpReward: 200,
      timeEstimate: "30 min",
      category: "Linked Lists",
      completed: true,
      locked: false,
      progress: 100
    },
    {
      id: 3,
      title: "Binary Tree Traversal",
      description: "Implement in-order, pre-order, and post-order traversals",
      difficulty: "Medium" as const,
      xpReward: 250,
      timeEstimate: "45 min",
      category: "Trees",
      completed: false,
      locked: false,
      progress: 60
    },
    {
      id: 4,
      title: "Dynamic Programming - Fibonacci",
      description: "Optimize fibonacci calculation using dynamic programming",
      difficulty: "Hard" as const,
      xpReward: 400,
      timeEstimate: "60 min",
      category: "Dynamic Programming",
      completed: false,
      locked: false
    },
    {
      id: 5,
      title: "Graph BFS/DFS",
      description: "Implement breadth-first and depth-first search algorithms",
      difficulty: "Hard" as const,
      xpReward: 500,
      timeEstimate: "90 min",
      category: "Graphs",
      completed: false,
      locked: true
    }
  ];

  const handleStartChallenge = (challengeId: number) => {
    console.log(`Starting challenge ${challengeId}`);
    // Here you would navigate to the challenge interface
  };

  if (!showDashboard) {
    return <LandingHero onEnterDashboard={() => setShowDashboard(true)} />;
  }

  return (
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {challenges.map((challenge) => (
                <ChallengeCard 
                  key={challenge.id}
                  challenge={challenge}
                  onStart={handleStartChallenge}
                />
              ))}
            </div>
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
  );
};

export default Index;
