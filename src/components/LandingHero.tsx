import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import heroBackground from "@/assets/hero-background.jpg";
import codeQuestLogo from "@/assets/codequest-logo.png";
import { Play, Zap, Trophy, Target, Users } from "lucide-react";

export const LandingHero = ({ onEnterDashboard }: { onEnterDashboard: () => void }) => {
  const stats = [
    { icon: Users, label: "Active Coders", value: "50K+" },
    { icon: Target, label: "Challenges", value: "1000+" },
    { icon: Trophy, label: "XP Awarded", value: "10M+" },
    { icon: Zap, label: "Lines of Code", value: "500M+" }
  ];

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Background */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${heroBackground})` }}
      />
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" />
      
      {/* Content */}
      <div className="relative z-10 container mx-auto px-4 text-center">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Logo and Title */}
          <div className="space-y-4">
            <img 
              src={codeQuestLogo} 
              alt="CodeQuest" 
              className="h-20 w-auto mx-auto animate-pulse-glow"
            />
            <h1 className="text-5xl md:text-7xl font-bold">
              <span className="text-neon-green">Code</span>
              <span className="text-electric-blue">Quest</span>
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto">
              Level up your programming skills with gamified challenges, 
              AI-powered feedback, and a global community of developers
            </p>
          </div>

          {/* Features */}
          <div className="flex flex-wrap justify-center gap-3">
            <Badge variant="secondary" className="text-sm glow-blue">
              🎮 Gamified Learning
            </Badge>
            <Badge variant="secondary" className="text-sm glow-green">
              🤖 AI-Powered Feedback
            </Badge>
            <Badge variant="secondary" className="text-sm glow-purple">
              🏆 Global Leaderboards
            </Badge>
            <Badge variant="secondary" className="text-sm">
              🔥 Daily Streaks
            </Badge>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button 
              size="lg" 
              variant="hero"
              onClick={onEnterDashboard}
              className="text-lg px-8 py-6"
            >
              <Play className="h-5 w-5" />
              Start Your Quest
            </Button>
            <Button size="lg" variant="gaming" className="text-lg px-8 py-6">
              <Trophy className="h-5 w-5" />
              View Leaderboard
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-12">
            {stats.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div key={index} className="space-y-2">
                  <div className="flex justify-center">
                    <div className="p-3 rounded-full bg-card/50 border border-border">
                      <Icon className="h-6 w-6 text-neon-green" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-2xl font-bold text-electric-blue">{stat.value}</div>
                    <div className="text-sm text-muted-foreground">{stat.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};