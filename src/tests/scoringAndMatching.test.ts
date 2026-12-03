import { describe, expect, it } from 'vitest';
import { calculateAssessmentResult, matchCoachesForFounder } from '../../server/scoring';

describe('Assessment Scoring Engine', () => {
  it('calculates overall and category percentages accurately without hardcoded scores', () => {
    const result = calculateAssessmentResult([
      { category: 'Leadership', scoreValue: 5, maxOptionScore: 5 },
      { category: 'Leadership', scoreValue: 4, maxOptionScore: 5 },
      { category: 'Conflict Management', scoreValue: 2, maxOptionScore: 5 },
      { category: 'Conflict Management', scoreValue: 1, maxOptionScore: 5 },
      { category: 'Board/Stakeholder Management', scoreValue: 3, maxOptionScore: 5 },
    ]);

    expect(result.overallScore).toBe(60); // 15 / 25 = 60%
    expect(result.strengths).toContain('Leadership');
    expect(result.developmentAreas[0]).toBe('Conflict Management');
    expect(result.recommendedFocus).toContain('Conflict Management');
  });

  it('handles empty answers safely', () => {
    const result = calculateAssessmentResult([]);
    expect(result.overallScore).toBe(0);
    expect(result.categoryScores).toHaveLength(0);
  });
});

describe('Rule-Based Coach Matching Engine', () => {
  it('ranks coaches higher when expertise, preferred areas, and availability align', () => {
    const matches = matchCoachesForFounder(
      {
        challenges: ['Co-Founder / C-Suite Conflict'],
        preferredAreas: ['Conflict Management'],
        developmentAreas: ['Conflict Management', 'Communication'],
      },
      [
        {
          userId: 'coach-a',
          fullName: 'Priya Nair',
          coachingAreas: ['Conflict Management', 'Executive Coaching'],
          expertiseAreas: ['Conflict Management', 'Communication'],
          hasUpcomingAvailability: true,
          yearsExperience: 14,
        },
        {
          userId: 'coach-b',
          fullName: 'Marcus Thorne',
          coachingAreas: ['Board Navigation'],
          expertiseAreas: ['Board/Stakeholder Management'],
          hasUpcomingAvailability: false,
          yearsExperience: 10,
        },
      ],
    );

    expect(matches[0].coachUserId).toBe('coach-a');
    expect(matches[0].score).toBeGreaterThan(matches[1].score);
    expect(matches[0].explanation).toContain('Priya Nair');
  });
});
