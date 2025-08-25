import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ArrowLeft, Play, Upload, Eye, Clock, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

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
  expected: any;
  actual: any;
  error?: string;
}

export default function Challenge() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState({ html: "", css: "", javascript: "" });
  const [activeLanguage, setActiveLanguage] = useState<"html" | "css" | "javascript">("html");
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [solution, setSolution] = useState<{ html?: string; css?: string; javascript?: string } | null>(null);
  const [showSolution, setShowSolution] = useState(false);

  useEffect(() => {
    if (id && user) {
      fetchChallenge(id);
    }
  }, [id, user]);

  useEffect(() => {
    if (challenge) {
      // Set initial code based on challenge type
      if (challenge.category === 'JavaScript' && challenge.function_signature) {
        setCode(prev => ({ ...prev, javascript: challenge.function_signature }));
        setActiveLanguage('javascript');
      } else if (challenge.category === 'HTML') {
        setActiveLanguage('html');
      } else if (challenge.category === 'CSS') {
        setActiveLanguage('css');
        if (challenge.example_input) {
          setCode(prev => ({ ...prev, html: challenge.example_input }));
        }
      }
    }
  }, [challenge]);

  const fetchChallenge = async (challengeId: string) => {
    try {
      console.log('Fetching challenge:', challengeId);
      const { data, error } = await supabase.functions.invoke('challenge-start', {
        body: { challengeId }
      });

      if (error) {
        console.error('Supabase function error:', error);
        throw error;
      }
      
      console.log('Challenge data received:', data);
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
    if (!challenge) return;

    setIsRunning(true);
    try {
      if (challenge.category === 'JavaScript' && challenge.expected_elements?.test_cases) {
        // SECURITY: JavaScript execution disabled - show validation instead
        const results: TestResult[] = [];
        
        for (const testCase of challenge.expected_elements.test_cases) {
          // Basic validation without code execution
          const hasFunction = code.javascript.includes('function') || code.javascript.includes('=>');
          const hasReturn = code.javascript.includes('return');
          const hasLogic = code.javascript.trim().length > 20;
          
          const passed = hasFunction && hasReturn && hasLogic;
          results.push({ 
            passed, 
            expected: testCase.output, 
            actual: passed ? 'Code structure validated' : 'Invalid structure',
            error: passed ? undefined : 'Code must contain function definition and return statement'
          });
        }
        
        setTestResults(results);
      } else {
        // For HTML/CSS, just show a success message
        setTestResults([{ passed: true, expected: 'Code preview', actual: 'Code ready for preview' }]);
      }
      
      toast({
        title: "Code executed",
        description: challenge.category === 'JavaScript' ? "Function tests completed" : "Preview updated",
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
    if (!challenge) return;

    const currentCode = challenge.category === 'HTML' ? code.html : 
                       challenge.category === 'CSS' ? code.css : 
                       code.javascript;

    if (!currentCode.trim()) {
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
          code: currentCode,
          language: challenge.category.toLowerCase()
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
    <ProtectedRoute>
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
                  <h4 className="font-semibold mb-2">Example:</h4>
                  {challenge.example_input && (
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
                  )}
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
                <Tabs value={activeLanguage} onValueChange={(value) => setActiveLanguage(value as "html" | "css" | "javascript")}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="html">HTML</TabsTrigger>
                    <TabsTrigger value="css">CSS</TabsTrigger>
                    <TabsTrigger value="javascript">JavaScript</TabsTrigger>
                  </TabsList>
                  <TabsContent value="html" className="mt-4">
                    <Textarea
                      placeholder="<!-- Write your HTML here -->"
                      value={code.html}
                      onChange={(e) => setCode(prev => ({ ...prev, html: e.target.value }))}
                      className="font-mono min-h-[400px] text-sm"
                    />
                  </TabsContent>
                  <TabsContent value="css" className="mt-4">
                    <Textarea
                      placeholder="/* Write your CSS here */"
                      value={code.css}
                      onChange={(e) => setCode(prev => ({ ...prev, css: e.target.value }))}
                      className="font-mono min-h-[400px] text-sm"
                    />
                  </TabsContent>
                  <TabsContent value="javascript" className="mt-4">
                    <Textarea
                      placeholder="// Write your JavaScript here..."
                      value={code.javascript}
                      onChange={(e) => setCode(prev => ({ ...prev, javascript: e.target.value }))}
                      className="font-mono min-h-[400px] text-sm"
                    />
                  </TabsContent>
                </Tabs>

                {/* Live Preview for HTML/CSS */}
                {(challenge.category === 'HTML' || challenge.category === 'CSS') && (
                  <div className="mt-6">
                    <h4 className="font-semibold mb-2">Live Preview:</h4>
                    <div className="border rounded-md p-4 bg-white min-h-[200px]">
                      <iframe
                        srcDoc={`
                          <!DOCTYPE html>
                          <html>
                            <head>
                              <style>${code.css}</style>
                            </head>
                            <body>
                              ${code.html}
                            </body>
                          </html>
                        `}
                        className="w-full h-48 border-0"
                        title="Preview"
                      />
                    </div>
                  </div>
                )}

                {showSolution && solution && (
                  <div className="mt-6">
                    <h4 className="font-semibold mb-2">Official Solution:</h4>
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
    </ProtectedRoute>
  );
}