-- Create challenges table
CREATE TABLE public.challenges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  problem_statement TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  category TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 100,
  time_estimate TEXT NOT NULL,
  sample_cases JSONB NOT NULL,
  test_cases JSONB NOT NULL,
  solution_code JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  date_assigned DATE NOT NULL DEFAULT CURRENT_DATE
);

-- Create user profiles table
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT,
  total_xp INTEGER NOT NULL DEFAULT 0,
  challenges_completed INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user challenge attempts table
CREATE TABLE public.user_challenge_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id),
  status TEXT NOT NULL CHECK (status IN ('not_started', 'in_progress', 'completed', 'failed')),
  code JSONB,
  completed_at TIMESTAMP WITH TIME ZONE,
  xp_earned INTEGER DEFAULT 0,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, challenge_id)
);

-- Create daily challenge assignments table
CREATE TABLE public.daily_challenge_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id),
  assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 4),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(assigned_date, position)
);

-- Enable RLS
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_challenge_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenge_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for challenges (public read)
CREATE POLICY "Challenges are publicly readable" 
ON public.challenges 
FOR SELECT 
USING (true);

-- RLS Policies for profiles
CREATE POLICY "Users can view all profiles" 
ON public.profiles 
FOR SELECT 
USING (true);

CREATE POLICY "Users can update their own profile" 
ON public.profiles 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile" 
ON public.profiles 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- RLS Policies for user challenge attempts
CREATE POLICY "Users can view their own attempts" 
ON public.user_challenge_attempts 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own attempts" 
ON public.user_challenge_attempts 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own attempts" 
ON public.user_challenge_attempts 
FOR UPDATE 
USING (auth.uid() = user_id);

-- RLS Policies for daily assignments (public read)
CREATE POLICY "Daily assignments are publicly readable" 
ON public.daily_challenge_assignments 
FOR SELECT 
USING (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_challenge_attempts_updated_at
  BEFORE UPDATE ON public.user_challenge_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert sample challenges
INSERT INTO public.challenges (title, description, problem_statement, difficulty, category, xp_reward, time_estimate, sample_cases, test_cases, solution_code) VALUES
('Two Sum', 'Find two numbers that add up to target', 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.', 'Easy', 'Arrays', 100, '15 min', 
'[{"input": {"nums": [2,7,11,15], "target": 9}, "output": [0,1]}, {"input": {"nums": [3,2,4], "target": 6}, "output": [1,2]}]'::jsonb,
'[{"input": {"nums": [2,7,11,15], "target": 9}, "output": [0,1]}, {"input": {"nums": [3,2,4], "target": 6}, "output": [1,2]}, {"input": {"nums": [3,3], "target": 6}, "output": [0,1]}]'::jsonb,
'{"python": "def twoSum(nums, target):\n    seen = {}\n    for i, num in enumerate(nums):\n        complement = target - num\n        if complement in seen:\n            return [seen[complement], i]\n        seen[num] = i\n    return []", "javascript": "function twoSum(nums, target) {\n    const seen = new Map();\n    for (let i = 0; i < nums.length; i++) {\n        const complement = target - nums[i];\n        if (seen.has(complement)) {\n            return [seen.get(complement), i];\n        }\n        seen.set(nums[i], i);\n    }\n    return [];\n}"}'::jsonb),

('Valid Parentheses', 'Check if brackets are balanced', 'Given a string s containing just the characters ''('', '')'', ''{'', ''}'', ''['' and '']'', determine if the input string is valid.', 'Easy', 'Stack', 100, '20 min',
'[{"input": {"s": "()"}, "output": true}, {"input": {"s": "()[]{}"}, "output": true}, {"input": {"s": "(]"}, "output": false}]'::jsonb,
'[{"input": {"s": "()"}, "output": true}, {"input": {"s": "()[]{}"}, "output": true}, {"input": {"s": "(]"}, "output": false}, {"input": {"s": "([)]"}, "output": false}]'::jsonb,
'{"python": "def isValid(s):\n    stack = []\n    mapping = {'')'': ''('', ''}'': ''{'', '']'': ''[''}\n    for char in s:\n        if char in mapping:\n            if not stack or stack.pop() != mapping[char]:\n                return False\n        else:\n            stack.append(char)\n    return not stack", "javascript": "function isValid(s) {\n    const stack = [];\n    const mapping = {'')'': ''('', ''}'': ''{'', '']'': ''[''};\n    for (let char of s) {\n        if (char in mapping) {\n            if (!stack.length || stack.pop() !== mapping[char]) {\n                return false;\n            }\n        } else {\n            stack.push(char);\n        }\n    }\n    return stack.length === 0;\n}"}'::jsonb),

('Reverse Linked List', 'Reverse a singly linked list', 'Given the head of a singly linked list, reverse the list, and return the reversed list.', 'Medium', 'Linked Lists', 150, '25 min',
'[{"input": {"head": [1,2,3,4,5]}, "output": [5,4,3,2,1]}, {"input": {"head": [1,2]}, "output": [2,1]}]'::jsonb,
'[{"input": {"head": [1,2,3,4,5]}, "output": [5,4,3,2,1]}, {"input": {"head": [1,2]}, "output": [2,1]}, {"input": {"head": []}, "output": []}]'::jsonb,
'{"python": "def reverseList(head):\n    prev = None\n    current = head\n    while current:\n        next_temp = current.next\n        current.next = prev\n        prev = current\n        current = next_temp\n    return prev", "javascript": "function reverseList(head) {\n    let prev = null;\n    let current = head;\n    while (current) {\n        const nextTemp = current.next;\n        current.next = prev;\n        prev = current;\n        current = nextTemp;\n    }\n    return prev;\n}"}'::jsonb),

('Binary Tree Inorder', 'Traverse binary tree inorder', 'Given the root of a binary tree, return the inorder traversal of its nodes'' values.', 'Hard', 'Trees', 200, '30 min',
'[{"input": {"root": [1,null,2,3]}, "output": [1,3,2]}, {"input": {"root": []}, "output": []}]'::jsonb,
'[{"input": {"root": [1,null,2,3]}, "output": [1,3,2]}, {"input": {"root": []}, "output": []}, {"input": {"root": [1]}, "output": [1]}]'::jsonb,
'{"python": "def inorderTraversal(root):\n    result = []\n    def inorder(node):\n        if node:\n            inorder(node.left)\n            result.append(node.val)\n            inorder(node.right)\n    inorder(root)\n    return result", "javascript": "function inorderTraversal(root) {\n    const result = [];\n    function inorder(node) {\n        if (node) {\n            inorder(node.left);\n            result.push(node.val);\n            inorder(node.right);\n        }\n    }\n    inorder(root);\n    return result;\n}"}'::jsonb);

-- Assign today's challenges
INSERT INTO public.daily_challenge_assignments (challenge_id, assigned_date, position)
SELECT id, CURRENT_DATE, ROW_NUMBER() OVER (ORDER BY created_at)
FROM public.challenges
LIMIT 4;