-- Meridian Executive Coaching Platform — Optional Development Seed Script
-- Run only in non-production environments to seed baseline assessments and curriculum modules.

INSERT INTO public.assessments (id, title, description, is_active, version)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Executive Leadership Diagnostic v1',
  'A structured 12-question baseline across Leadership, Decision Making, Communication, Emotional Intelligence, Conflict Management, and Board Governance.',
  TRUE,
  1
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.leadership_modules (id, slug, title, area, summary, estimated_minutes, is_published, sort_order)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'leadership-psychology', 'Leadership Psychology', 'Leadership Psychology', 'Self-awareness under pressure, cognitive load, emotional regulation, and executive presence.', 45, TRUE, 1),
  ('22222222-2222-4222-8222-222222222202', 'board-navigation', 'Board Navigation', 'Board Navigation', 'Managing board dynamics, investor narratives, pre-read architecture, and governance alignment.', 40, TRUE, 2),
  ('22222222-2222-4222-8222-222222222203', 'conflict-management', 'Conflict Management', 'Conflict Management', 'Navigating co-founder tension, executive team friction, and high-stakes accountability dialogues.', 40, TRUE, 3)
ON CONFLICT (slug) DO NOTHING;
