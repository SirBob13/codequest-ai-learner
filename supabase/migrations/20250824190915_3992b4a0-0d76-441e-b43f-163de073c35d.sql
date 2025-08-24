-- Update challenges table to support HTML/CSS/JS tasks
ALTER TABLE challenges 
DROP COLUMN IF EXISTS sample_cases,
DROP COLUMN IF EXISTS test_cases,
DROP COLUMN IF EXISTS solution_code;

ALTER TABLE challenges 
ADD COLUMN IF NOT EXISTS example_input TEXT,
ADD COLUMN IF NOT EXISTS example_output TEXT,
ADD COLUMN IF NOT EXISTS function_signature TEXT,
ADD COLUMN IF NOT EXISTS language TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS expected_elements JSONB;

-- Insert sample HTML/CSS/JS tasks
INSERT INTO challenges (
  title, description, problem_statement, difficulty, category, 
  xp_reward, time_estimate, example_input, example_output, 
  function_signature, language, expected_elements
) VALUES 
-- HTML Tasks
(
  'Create a Login Form',
  'Build a simple login form with username, password, and submit button',
  'Create a login form that includes:\n- Username input field\n- Password input field\n- Submit button\n- Proper form structure',
  'Easy',
  'HTML',
  50,
  '10 minutes',
  '',
  '<form>\n  <input type="text" placeholder="Username" required>\n  <input type="password" placeholder="Password" required>\n  <button type="submit">Login</button>\n</form>',
  NULL,
  '{"html"}',
  '{"required_tags": ["form", "input", "button"], "input_types": ["text", "password"], "button_type": "submit"}'
),
(
  'Build a Navigation Menu',
  'Create a horizontal navigation menu with multiple links',
  'Build a navigation menu that includes:\n- Navigation container\n- At least 4 menu items\n- Proper semantic HTML structure',
  'Easy',
  'HTML',
  60,
  '15 minutes',
  '',
  '<nav>\n  <ul>\n    <li><a href="#home">Home</a></li>\n    <li><a href="#about">About</a></li>\n    <li><a href="#services">Services</a></li>\n    <li><a href="#contact">Contact</a></li>\n  </ul>\n</nav>',
  NULL,
  '{"html"}',
  '{"required_tags": ["nav", "ul", "li", "a"], "min_links": 4}'
),

-- CSS Tasks
(
  'Button Hover Effect',
  'Style a button with hover effects and rounded corners',
  'Create CSS styles for a button that:\n- Has rounded corners\n- Changes color on hover\n- Scales up slightly when hovered\n- Has smooth transitions',
  'Easy',
  'CSS',
  75,
  '15 minutes',
  '<button>Click me</button>',
  'button {\n  border-radius: 8px;\n  background: #007bff;\n  color: white;\n  padding: 10px 20px;\n  border: none;\n  transition: all 0.3s ease;\n}\n\nbutton:hover {\n  background: #0056b3;\n  transform: scale(1.05);\n}',
  NULL,
  '{"css"}',
  '{"required_properties": ["border-radius", "background", "transition", "transform"], "hover_required": true}'
),
(
  'Responsive Card Layout',
  'Create a responsive card component using CSS Grid',
  'Design a card layout that:\n- Uses CSS Grid for layout\n- Is responsive (mobile-first)\n- Has proper spacing and shadows\n- Contains image, title, and description',
  'Medium',
  'CSS',
  100,
  '20 minutes',
  '<div class="card">\n  <img src="image.jpg" alt="Card image">\n  <h3>Card Title</h3>\n  <p>Card description text goes here.</p>\n</div>',
  '.card {\n  display: grid;\n  grid-template-rows: auto auto 1fr;\n  border-radius: 12px;\n  box-shadow: 0 4px 6px rgba(0,0,0,0.1);\n  overflow: hidden;\n  max-width: 300px;\n}\n\n.card img {\n  width: 100%;\n  height: 200px;\n  object-fit: cover;\n}\n\n.card h3, .card p {\n  padding: 0 16px;\n}\n\n.card h3 {\n  margin: 16px 0 8px;\n}\n\n.card p {\n  margin: 0 0 16px;\n  color: #666;\n}',
  NULL,
  '{"css"}',
  '{"required_properties": ["display", "grid-template-rows", "border-radius", "box-shadow"], "responsive_required": true}'
),

-- JavaScript Tasks
(
  'Reverse a String',
  'Write a function that takes a string and returns it reversed',
  'Create a function called reverseString that:\n- Takes a string as parameter\n- Returns the string in reverse order\n- Handles empty strings correctly',
  'Easy',
  'JavaScript',
  80,
  '10 minutes',
  'hello',
  'olleh',
  'function reverseString(str) {\n  // your code here\n}',
  '{"javascript"}',
  '{"function_name": "reverseString", "test_cases": [{"input": "hello", "output": "olleh"}, {"input": "world", "output": "dlrow"}, {"input": "", "output": ""}]}'
),
(
  'Calculate Array Sum',
  'Write a function to calculate the sum of all numbers in an array',
  'Create a function called calculateSum that:\n- Takes an array of numbers as parameter\n- Returns the sum of all numbers\n- Handles empty arrays (return 0)',
  'Easy',
  'JavaScript',
  85,
  '12 minutes',
  '[1, 2, 3, 4, 5]',
  '15',
  'function calculateSum(numbers) {\n  // your code here\n}',
  '{"javascript"}',
  '{"function_name": "calculateSum", "test_cases": [{"input": [1, 2, 3, 4, 5], "output": 15}, {"input": [10, -5, 3], "output": 8}, {"input": [], "output": 0}]}'
),
(
  'Find Largest Number',
  'Write a function to find the largest number in an array',
  'Create a function called findLargest that:\n- Takes an array of numbers as parameter\n- Returns the largest number in the array\n- Handles negative numbers correctly',
  'Easy',
  'JavaScript',
  90,
  '15 minutes',
  '[3, 7, 2, 9, 1]',
  '9',
  'function findLargest(numbers) {\n  // your code here\n}',
  '{"javascript"}',
  '{"function_name": "findLargest", "test_cases": [{"input": [3, 7, 2, 9, 1], "output": 9}, {"input": [-1, -5, -2], "output": -1}, {"input": [42], "output": 42}]}'
);

-- Clear existing daily assignments and create new ones
DELETE FROM daily_challenge_assignments;

-- Assign today's challenges (3 tasks: HTML, CSS, JS)
INSERT INTO daily_challenge_assignments (challenge_id, position, assigned_date)
SELECT id, ROW_NUMBER() OVER (ORDER BY category, title), CURRENT_DATE
FROM challenges 
WHERE category IN ('HTML', 'CSS', 'JavaScript')
LIMIT 4;

-- Enable pg_cron extension for daily task rotation
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create function to rotate daily challenges
CREATE OR REPLACE FUNCTION rotate_daily_challenges()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  -- Clear previous day assignments
  DELETE FROM daily_challenge_assignments 
  WHERE assigned_date < CURRENT_DATE;
  
  -- Assign new challenges for today (4 challenges: mix of HTML, CSS, JS)
  INSERT INTO daily_challenge_assignments (challenge_id, position, assigned_date)
  SELECT 
    id, 
    ROW_NUMBER() OVER (ORDER BY RANDOM()), 
    CURRENT_DATE
  FROM challenges 
  WHERE category IN ('HTML', 'CSS', 'JavaScript')
  ORDER BY RANDOM()
  LIMIT 4;
END;
$$;

-- Schedule daily challenge rotation at midnight UTC
SELECT cron.schedule(
  'rotate-daily-challenges',
  '0 0 * * *', -- every day at midnight
  $$SELECT rotate_daily_challenges();$$
);