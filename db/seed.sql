-- Starter topics for a new SpeaKen database. Safe to run many times.
-- Accounts are created on the site.
INSERT INTO topics (title, category, difficulty, description, key_facts)
SELECT v.title, v.category, v.difficulty, v.description, v.key_facts::jsonb
FROM (VALUES
    ('Self introduction', 'Society', 'beginner', 'Introduce yourself and say what you like to do.',
     '["Say your name and where you are from.", "Name two things you enjoy.", "Finish with a plan for this year."]'),
    ('University life', 'Education', 'beginner', 'Talk about your campus and your usual day.',
     '["Describe one ordinary day.", "Say what is easy and what is difficult.", "Give advice to a new student."]'),
    ('Job interview', 'Business', 'intermediate', 'Present your strengths to an employer.',
     '["Choose two strengths.", "Prove each one with an example.", "Explain why you want this job."]'),
    ('A place worth visiting', 'Travel', 'intermediate', 'Recommend a place to a visitor.',
     '["Say where it is.", "Describe what people can do there.", "Compare it with another place."]'),
    ('Technology in education', 'Technology', 'advanced', 'Discuss how technology changes learning.',
     '["Give one advantage and one risk.", "Use an example from your own studies.", "State your opinion clearly."]')
) AS v(title, category, difficulty, description, key_facts)
WHERE NOT EXISTS (SELECT 1 FROM topics t WHERE t.title = v.title);
