import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Play, Upload, Eye, Clock, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Challenge {
  id: string;
  title: string;
  description: string;
  problem_statement: string;
  difficulty: string;
  category: string;
  xp_reward: number;
  time_estimate: string;
  sample_cases: any[];
}

interface TestResult {
  passed: boolean;
  expected: any;
  actual: any;
  error?: string;
}

export default function Challenge() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState({ python: "", javascript: "" });
  const [activeLanguage, setActiveLanguage] = useState<"python" | "javascript">("javascript");
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [solution, setSolution] = useState<{ python: string; javascript: string } | null>(null);
  const [showSolution, setShowSolution] = useState(false);

  useEffect(() => {
    if (id) {
      fetchChallenge(id);
    }
  }, [id]);

  const fetchChallenge = async (challengeId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('challenge-start', {
        body: { challengeId }
      });

      if (error) throw error;
      
      setChallenge(data.challenge);
    } catch (error) {
      console.error('Error fetching challenge:', error);
      toast({
        title: "Error",
        description: "Failed to load challenge",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const runCode = async () => {
    if (!challenge || !code[activeLanguage].trim()) {
      toast({
        title: "Error",
        description: "Please enter some code first",
        variant: "destructive"
      });
      return;
    }

    setIsRunning(true);
    try {
      // Run against sample cases only
      const results: TestResult[] = [];
      
      for (const testCase of challenge.sample_cases) {
        try {
          let result;
          if (activeLanguage === 'javascript') {
            const funcCode = `(${code[activeLanguage]})`;
            const func = eval(funcCode);
            result = func(testCase.input.nums || testCase.input.s || testCase.input.head || testCase.input.root, testCase.input.target);
          }
          
          const passed = JSON.stringify(result) === JSON.stringify(testCase.output);
          results.push({ passed, expected: testCase.output, actual: result });
        } catch (err: any) {
          results.push({ passed: false, error: err.message, expected: testCase.output, actual: null });
        }
      }
      
      setTestResults(results);
      toast({
        title: results.every(r => r.passed) ? "Success!" : "Some tests failed",
        description: `${results.filter(r => r.passed).length}/${results.length} test cases passed`,
        variant: results.every(r => r.passed) ? "default" : "destructive"
      });
    } catch (error) {
      console.error('Error running code:', error);
      toast({
        title: "Error",
        description: "Failed to run code",
        variant: "destructive"
      });
    } finally {
      setIsRunning(false);
    }
  };

  const submitCode = async () => {
    if (!challenge || !code[activeLanguage].trim()) {
      toast({
        title: "Error",
        description: "Please enter some code first",
        variant: "destructive"
      });
      return;
    }

    setIsRunning(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast({
          title: "Authentication Required",
          description: "Please sign in to submit your solution",
          variant: "destructive"
        });
        return;
      }

      const { data, error } = await supabase.functions.invoke('challenge-submit', {
        body: {
          challengeId: challenge.id,
          code: code[activeLanguage],
          language: activeLanguage
        }
      });

      if (error) throw error;

      setTestResults(data.results);
      
      if (data.success) {
        toast({
          title: "Congratulations!",
          description: `Challenge completed! You earned ${data.xpEarned} XP`,
        });
      } else {
        toast({
          title: "Solution Incorrect",
          description: "Your solution didn't pass all test cases. Keep trying!",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error submitting code:', error);
      toast({
        title: "Error",
        description: "Failed to submit solution",
        variant: "destructive"
      });
    } finally {
      setIsRunning(false);
    }
  };

  const fetchSolution = async () => {
    if (!challenge) return;

    try {
      const { data, error } = await supabase.functions.invoke('challenge-solution', {
        body: { challengeId: challenge.id }
      });

      if (error) throw error;
      
      setSolution(data.solution);
      setShowSolution(true);
    } catch (error) {
      console.error('Error fetching solution:', error);
      toast({
        title: "Error",
        description: "Failed to load solution",
        variant: "destructive"
      });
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
      <div className="min-h-screen bg-gradient-dark flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-neon-green mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading challenge...</p>
        </div>
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="min-h-screen bg-gradient-dark flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Challenge not found</h1>
          <Button onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-dark">
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => navigate('/')} className="mb-4">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-2">{challenge.title}</h1>
              <p className="text-muted-foreground">{challenge.description}</p>
            </div>
            <div className="flex items-center gap-4">
              <Badge className={getDifficultyColor(challenge.difficulty)}>
                {challenge.difficulty}
              </Badge>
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Problem Statement */}
          <Card>
            <CardHeader>
              <CardTitle>Problem Statement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="prose prose-invert max-w-none">
                <p className="whitespace-pre-wrap">{challenge.problem_statement}</p>
              </div>
              
              <div>
                <h4 className="font-semibold mb-2">Sample Test Cases:</h4>
                <div className="space-y-2">
                  {challenge.sample_cases.map((testCase, index) => (
                    <div key={index} className="bg-muted/20 p-3 rounded-md text-sm font-mono">
                      <div><strong>Input:</strong> {JSON.stringify(testCase.input)}</div>
                      <div><strong>Output:</strong> {JSON.stringify(testCase.output)}</div>
                    </div>
                  ))}
                </div>
              </div>

              {testResults.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Test Results:</h4>
                  <div className="space-y-2">
                    {testResults.map((result, index) => (
                      <div key={index} className={`p-3 rounded-md text-sm ${result.passed ? 'bg-neon-green/10 border border-neon-green/30' : 'bg-destructive/10 border border-destructive/30'}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={result.passed ? 'text-neon-green' : 'text-destructive'}>
                            {result.passed ? '✓ PASSED' : '✗ FAILED'}
                          </span>
                        </div>
                        {result.error && (
                          <div className="text-destructive text-xs">Error: {result.error}</div>
                        )}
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
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Code Editor</CardTitle>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={runCode}
                    disabled={isRunning}
                  >
                    <Play className="h-4 w-4" />
                    {isRunning ? 'Running...' : 'Run'}
                  </Button>
                  <Button 
                    variant="quest" 
                    size="sm" 
                    onClick={submitCode}
                    disabled={isRunning}
                  >
                    <Upload className="h-4 w-4" />
                    Submit
                  </Button>
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    onClick={fetchSolution}
                  >
                    <Eye className="h-4 w-4" />
                    Solution
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs value={activeLanguage} onValueChange={(value) => setActiveLanguage(value as "python" | "javascript")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="javascript">JavaScript</TabsTrigger>
                  <TabsTrigger value="python">Python</TabsTrigger>
                </TabsList>
                <TabsContent value="javascript" className="mt-4">
                  <Textarea
                    placeholder="// Write your JavaScript solution here..."
                    value={code.javascript}
                    onChange={(e) => setCode(prev => ({ ...prev, javascript: e.target.value }))}
                    className="font-mono min-h-[400px] text-sm"
                  />
                </TabsContent>
                <TabsContent value="python" className="mt-4">
                  <Textarea
                    placeholder="# Write your Python solution here..."
                    value={code.python}
                    onChange={(e) => setCode(prev => ({ ...prev, python: e.target.value }))}
                    className="font-mono min-h-[400px] text-sm"
                  />
                </TabsContent>
              </Tabs>

              {showSolution && solution && (
                <div className="mt-6">
                  <h4 className="font-semibold mb-2">Official Solution:</h4>
                  <Tabs defaultValue="javascript">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="javascript">JavaScript</TabsTrigger>
                      <TabsTrigger value="python">Python</TabsTrigger>
                    </TabsList>
                    <TabsContent value="javascript" className="mt-4">
                      <div className="bg-muted/20 p-4 rounded-md">
                        <pre className="text-sm font-mono whitespace-pre-wrap">{solution.javascript}</pre>
                      </div>
                    </TabsContent>
                    <TabsContent value="python" className="mt-4">
                      <div className="bg-muted/20 p-4 rounded-md">
                        <pre className="text-sm font-mono whitespace-pre-wrap">{solution.python}</pre>
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}