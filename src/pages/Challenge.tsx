import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import {
  ArrowLeft,
  Play,
  Upload,
  Eye,
  Clock,
  Star,
  Lightbulb,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/lib/taskStatus";

interface Challenge {
  id: string;
  title: string;
  description: string;
  problem_statement: string;
  difficulty: string;
  category: string;
  xp_reward: number;
  time_estimate: string;
  example_input: string;
  example_output: string;
  function_signature?: string;
  language: string[];
  expected_elements: any;
}

interface TestResult {
  passed: boolean;
  expected: unknown;
  actual: unknown;
  error?: string;
  note?: string;
}

interface HintData {
  level: number;
  label: string;
  text: string;
  totalHints: number;
  isLastHint: boolean;
}

export default function Challenge() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<TaskStatus>("available");
  const [code, setCode] = useState({ html: "", css: "", javascript: "" });
  const [activeLanguage, setActiveLanguage] = useState<"html" | "css" | "javascript">("html");
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Hint system state
  const [hints, setHints] = useState<HintData[]>([]);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);

  // Solution + completion modal
  const [solution, setSolution] = useState<{ html?: string; css?: string; javascript?: string } | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);

  const fetchChallenge = useCallback(
    async (challengeId: string) => {
      try {
        const { data, error } = await supabase.functions.invoke("challenge-start", {
          body: { challengeId },
        });

        if (error) throw error;

        const challengeData: Challenge = data.challenge;
        setChallenge(challengeData);

        // Restore saved draft code so "Continue" resumes where they left off,
        // otherwise seed the editor with the appropriate starter template.
        const saved = data.savedCode as Record<string, string> | null | undefined;
        if (saved && (saved.html || saved.css || saved.javascript)) {
          setCode((prev) => ({
            html: saved.html ?? prev.html,
            css: saved.css ?? prev.css,
            javascript: saved.javascript ?? prev.javascript,
          }));
        } else if (challengeData.category === "JavaScript" && challengeData.function_signature) {
          setCode((prev) => ({ ...prev, javascript: challengeData.function_signature as string }));
        } else if (challengeData.category === "CSS" && challengeData.example_input) {
          setCode((prev) => ({ ...prev, html: challengeData.example_input }));
        }

        if (challengeData.category === "JavaScript") setActiveLanguage("javascript");
        else if (challengeData.category === "HTML") setActiveLanguage("html");
        else if (challengeData.category === "CSS") setActiveLanguage("css");

        setStatus(data.status === "expired" ? "expired" : data.status === "completed" ? "completed" : data.status === "in_progress" ? "in_progress" : "available");
      } catch (err) {
        console.error("Error fetching challenge:", err);
        toast({
          title: "Error",
          description: "Failed to load challenge",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (id && user) {
      fetchChallenge(id);
    }
  }, [id, user, fetchChallenge]);

  const currentCode = () => {
    if (!challenge) return "";
    return challenge.category === "HTML" ? code.html : challenge.category === "CSS" ? code.css : code.javascript;
  };

  const runCode = async () => {
    if (!challenge) return;
    setIsRunning(true);
    try {
      if (challenge.category === "JavaScript" && challenge.expected_elements?.test_cases) {
        const results: TestResult[] = [];
        for (const testCase of challenge.expected_elements.test_cases) {
          const hasFunction = code.javascript.includes("function") || code.javascript.includes("=>");
          const hasReturn = code.javascript.includes("return");
          const hasLogic = code.javascript.trim().length > 20;
          const passed = hasFunction && hasReturn && hasLogic;
          results.push({
            passed,
            expected: testCase.output,
            actual: passed ? "Code structure validated" : "Invalid structure",
            error: passed ? undefined : "Code must contain a function definition and a return statement",
          });
        }
        setTestResults(results);
      } else {
        setTestResults([{ passed: true, expected: "Code preview", actual: "Code ready for preview" }]);
      }
    } catch (err) {
      console.error("Error running code:", err);
      toast({ title: "Error", description: "Failed to run code", variant: "destructive" });
    } finally {
      setIsRunning(false);
    }
  };

  const submitCode = async () => {
    if (!challenge) return;

    const codeText = currentCode();
    if (!codeText.trim()) {
      toast({ title: "Error", description: "Please enter some code first", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("challenge-submit", {
        body: {
          challengeId: challenge.id,
          code: codeText,
          language: challenge.category.toLowerCase(),
        },
      });

      if (error) throw error;

      setTestResults(data.results ?? []);

      if (data.success) {
        setStatus("completed");
        setXpEarned(data.xpEarned ?? 0);
        setShowCompletion(true);
      } else {
        toast({
          title: "Solution Incorrect",
          description: "Your solution didn't pass all checks. Keep trying!",
          variant: "destructive",
        });
      }
    } catch (err) {
      console.error("Error submitting code:", err);

      const fnError = err as { context?: { status?: number }; status?: number } | undefined;
      const body = fnError?.context?.status ?? fnError?.status ?? 500;
      if (body === 409) {
        setStatus("completed");
        setShowCompletion(true);
        toast({ title: "Already completed", description: "This challenge was already completed." });
      } else if (body === 410) {
        setStatus("expired");
        toast({ title: "Challenge expired", description: "This daily challenge is no longer available.", variant: "destructive" });
      } else {
        toast({ title: "Error", description: "Failed to submit solution", variant: "destructive" });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestHint = async () => {
    if (!challenge) return;
    setHintLoading(true);
    setHintError(null);
    try {
      const { data, error } = await supabase.functions.invoke("challenge-hint", {
        body: { challengeId: challenge.id },
      });

      if (error) throw error;

      const hint: HintData = data.hint;
      setHints((prev) => {
        // Avoid duplicate tiers on re-request.
        if (prev.some((h) => h.level === hint.level)) return prev;
        return [...prev, hint].sort((a, b) => a.level - b.level);
      });
    } catch (err) {
      console.error("Error fetching hint:", err);
      setHintError("Couldn't load a hint right now. Please try again.");
    } finally {
      setHintLoading(false);
    }
  };

  const fetchSolution = async () => {
    if (!challenge) return;
    try {
      const { data, error } = await supabase.functions.invoke("challenge-solution", {
        body: { challengeId: challenge.id },
      });
      if (error) throw error;
      setSolution(data);
      setShowSolution(true);
    } catch (err) {
      console.error("Error fetching solution:", err);
      toast({ title: "Error", description: "Solution is available after completing the challenge", variant: "destructive" });
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Easy": return "text-neon-green border-neon-green/30 bg-neon-green/10";
      case "Medium": return "text-warning-orange border-warning-orange/30 bg-warning-orange/10";
      case "Hard": return "text-destructive border-destructive/30 bg-destructive/10";
      default: return "text-muted-foreground";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-dark">
        <div className="container mx-auto px-4 py-6 space-y-6">
          <Skeleton className="h-9 w-40" />
          <div className="flex items-center justify-between">
            <div className="space-y-3">
              <Skeleton className="h-9 w-64" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-6 w-20" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-[420px] rounded-xl" />
            <Skeleton className="h-[420px] rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="min-h-screen bg-gradient-dark flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Challenge not found</h1>
          <Button onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const isCompleted = status === "completed";
  const isExpired = status === "expired";
  const controlsDisabled = isCompleted || isExpired;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gradient-dark">
        <div className="container mx-auto px-4 py-6">
          <div className="mb-6">
            <Button variant="ghost" onClick={() => navigate("/")} className="mb-4 active:scale-[0.97]">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-3xl font-bold mb-2">{challenge.title}</h1>
                <p className="text-muted-foreground">{challenge.description}</p>
              </div>
              <div className="flex items-center gap-4">
                <Badge className={getDifficultyColor(challenge.difficulty)}>{challenge.difficulty}</Badge>
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-cyber-purple" />
                  <span className="text-cyber-purple font-medium">{challenge.xp_reward} XP</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{challenge.time_estimate}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Status banner */}
          {isCompleted && (
            <div className="mb-6 rounded-xl border border-neon-green/40 bg-neon-green/10 p-4 flex items-center gap-3 animate-card-enter">
              <CheckCircle2 className="h-6 w-6 text-neon-green" />
              <div>
                <p className="font-semibold text-neon-green">Challenge Completed</p>
                <p className="text-sm text-muted-foreground">You earned {challenge.xp_reward} XP for this challenge.</p>
              </div>
            </div>
          )}
          {isExpired && (
            <div className="mb-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex items-center gap-3 animate-card-enter">
              <Lock className="h-6 w-6 text-destructive" />
              <div>
                <p className="font-semibold text-destructive">Challenge Expired</p>
                <p className="text-sm text-muted-foreground">This daily challenge is no longer available. A new set is now live.</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Problem Statement */}
            <Card className="animate-card-enter">
              <CardHeader>
                <CardTitle>Problem Statement</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="prose prose-invert max-w-none">
                  <p className="whitespace-pre-wrap">{challenge.problem_statement}</p>
                </div>

                {challenge.example_input && (
                  <div>
                    <h4 className="font-semibold mb-2">Example:</h4>
                    <div className="space-y-2">
                      <div className="bg-muted/20 p-3 rounded-md text-sm font-mono">
                        <div><strong>Input:</strong></div>
                        <pre className="whitespace-pre-wrap">{challenge.example_input}</pre>
                      </div>
                      <div className="bg-muted/20 p-3 rounded-md text-sm font-mono">
                        <div><strong>Expected Output:</strong></div>
                        <pre className="whitespace-pre-wrap">{challenge.example_output}</pre>
                      </div>
                    </div>
                  </div>
                )}

                {/* Progressive hints */}
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold">Hints</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={requestHint}
                      disabled={hintLoading || controlsDisabled}
                      className="active:scale-[0.97]"
                    >
                      {hintLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Lightbulb className="h-4 w-4 text-warning-orange" />
                      )}
                      {hintLoading ? "Loading hint..." : hints.length ? "Get another hint" : "Get a hint"}
                    </Button>
                  </div>

                  {hintError && <p className="text-sm text-destructive mt-2">{hintError}</p>}

                  {hints.length > 0 && (
                    <div className="space-y-2 mt-2">
                      {hints.map((hint) => (
                        <div
                          key={hint.level}
                          className={cn(
                            "p-3 rounded-md border text-sm animate-card-enter",
                            hint.level < hint.totalHints - 1
                              ? "border-electric-blue/30 bg-electric-blue/5"
                              : "border-warning-orange/30 bg-warning-orange/5"
                          )}
                        >
                          <div className={cn("font-medium mb-1 text-xs uppercase tracking-wide", hint.level < hint.totalHints - 1 ? "text-electric-blue" : "text-warning-orange")}>
                            {hint.label}
                          </div>
                          <p className="text-muted-foreground">{hint.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {testResults.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Test Results:</h4>
                    <div className="space-y-2">
                      {testResults.map((result, index) => (
                        <div
                          key={index}
                          className={cn(
                            "p-3 rounded-md text-sm border transition-all",
                            result.passed
                              ? "bg-neon-green/10 border-neon-green/30"
                              : "bg-destructive/10 border-destructive/30"
                          )}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className={result.passed ? "text-neon-green" : "text-destructive"}>
                              {result.passed ? "✓ PASSED" : "✗ FAILED"}
                            </span>
                          </div>
                          {result.error && <div className="text-destructive text-xs">Error: {result.error}</div>}
                          {result.note && <div className="text-muted-foreground text-xs">{result.note}</div>}
                          <div className="text-xs font-mono">
                            <div>Expected: {JSON.stringify(result.expected)}</div>
                            <div>Actual: {JSON.stringify(result.actual)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Code Editor */}
            <Card className="animate-card-enter" style={{ animationDelay: "80ms" }}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Code Editor</CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={runCode} disabled={isRunning || controlsDisabled} className="active:scale-[0.97]">
                      {isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                      {isRunning ? "Running..." : "Run"}
                    </Button>
                    <Button variant="quest" size="sm" onClick={submitCode} disabled={isSubmitting || controlsDisabled} className="active:scale-[0.97]">
                      {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {isSubmitting ? "Submitting..." : "Submit"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={fetchSolution}
                      disabled={!isCompleted}
                      className="active:scale-[0.97]"
                    >
                      <Eye className="h-4 w-4" />
                      Solution
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs
                  value={activeLanguage}
                  onValueChange={(value) => setActiveLanguage(value as "html" | "css" | "javascript")}
                >
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="html">HTML</TabsTrigger>
                    <TabsTrigger value="css">CSS</TabsTrigger>
                    <TabsTrigger value="javascript">JavaScript</TabsTrigger>
                  </TabsList>
                  <TabsContent value="html" className="mt-4">
                    <Textarea
                      placeholder="<!-- Write your HTML here -->"
                      value={code.html}
                      onChange={(e) => setCode((prev) => ({ ...prev, html: e.target.value }))}
                      disabled={controlsDisabled}
                      className="font-mono min-h-[400px] text-sm disabled:opacity-60"
                    />
                  </TabsContent>
                  <TabsContent value="css" className="mt-4">
                    <Textarea
                      placeholder="/* Write your CSS here */"
                      value={code.css}
                      onChange={(e) => setCode((prev) => ({ ...prev, css: e.target.value }))}
                      disabled={controlsDisabled}
                      className="font-mono min-h-[400px] text-sm disabled:opacity-60"
                    />
                  </TabsContent>
                  <TabsContent value="javascript" className="mt-4">
                    <Textarea
                      placeholder="// Write your JavaScript here..."
                      value={code.javascript}
                      onChange={(e) => setCode((prev) => ({ ...prev, javascript: e.target.value }))}
                      disabled={controlsDisabled}
                      className="font-mono min-h-[400px] text-sm disabled:opacity-60"
                    />
                  </TabsContent>
                </Tabs>

                {(challenge.category === "HTML" || challenge.category === "CSS") && (
                  <div className="mt-6">
                    <h4 className="font-semibold mb-2">Live Preview:</h4>
                    <div className="border rounded-md p-4 bg-white min-h-[200px]">
                      <iframe
                        srcDoc={`<!DOCTYPE html><html><head><style>${code.css}</style></head><body>${code.html}</body></html>`}
                        className="w-full h-48 border-0"
                        title="Preview"
                      />
                    </div>
                  </div>
                )}

                {showSolution && solution && (
                  <div className="mt-6 animate-card-enter">
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-cyber-purple" /> Official Solution:
                    </h4>
                    <div className="bg-muted/20 p-4 rounded-md">
                      <pre className="text-sm font-mono whitespace-pre-wrap">
                        {solution[challenge.category.toLowerCase() as keyof typeof solution]}
                      </pre>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Completion celebration modal */}
      {showCompletion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setShowCompletion(false)} />
          <div className="relative w-full max-w-md rounded-2xl border border-neon-green/40 bg-card p-8 text-center shadow-2xl animate-pop">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-neon-green/15">
              <CheckCircle2 className="h-10 w-10 text-neon-green animate-pop" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Challenge Completed!</h2>
            <p className="text-muted-foreground mb-4">
              You crushed <span className="text-foreground font-medium">{challenge.title}</span>
            </p>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-cyber-purple/10 border border-cyber-purple/30 px-4 py-1.5">
              <Star className="h-4 w-4 text-cyber-purple" />
              <span className="font-semibold text-cyber-purple">+{xpEarned} XP</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button variant="quest" onClick={() => navigate("/")} className="active:scale-[0.97]">
                Back to Dashboard
              </Button>
              <Button variant="outline" onClick={() => setShowCompletion(false)} className="active:scale-[0.97]">
                Keep Coding
              </Button>
            </div>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}
