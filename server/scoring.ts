export interface CategoryScore {
  category: string;
  score: number;
  maxScore: number;
  percentage: number;
  questionCount: number;
}

export interface AssessmentCalculation {
  overallScore: number;
  categoryScores: CategoryScore[];
  strengths: string[];
  developmentAreas: string[];
  recommendedFocus: string[];
  suggestedTopics: string[];
}

export interface QuestionAnswerInput {
  category: string;
  scoreValue: number;
  maxOptionScore?: number;
}

const CATEGORY_TO_MODULE_AREA: Record<string, string> = {
  'Leadership': 'Leadership Psychology',
  'Decision Making': 'Leadership Psychology',
  'Emotional Intelligence': 'Leadership Psychology',
  'Communication': 'Leadership Psychology',
  'Board/Stakeholder Management': 'Board Navigation',
  'Conflict Management': 'Conflict Management',
};

const CATEGORY_TOPICS: Record<string, string[]> = {
  'Leadership': ['Executive Delegation & Leverage', 'Scaling Culture Past 50 Employees'],
  'Decision Making': ['High-Velocity Reversible vs. Irreversible Decisions', 'Decision Architecture Under Uncertainty'],
  'Communication': ['Cascading Strategy to Functional Leads', 'Crisp Executive Storytelling'],
  'Emotional Intelligence': ['Self-Regulation in High-Stakes Reviews', 'Reading Unspoken Team Dynamics'],
  'Conflict Management': ['Co-Founder & C-Suite Alignment Dialogues', 'Addressing Underperformance Early'],
  'Board/Stakeholder Management': ['Designing Strategic Board Pre-Reads', 'Managing Investor Expectations Through Pivots'],
};

export function calculateAssessmentResult(answers: QuestionAnswerInput[]): AssessmentCalculation {
  if (answers.length === 0) {
    return {
      overallScore: 0,
      categoryScores: [],
      strengths: [],
      developmentAreas: [],
      recommendedFocus: ['Leadership Psychology'],
      suggestedTopics: ['Executive Self-Awareness Baseline'],
    };
  }

  const grouped = new Map<string, { total: number; max: number; count: number }>();

  for (const ans of answers) {
    const current = grouped.get(ans.category) || { total: 0, max: 0, count: 0 };
    current.total += ans.scoreValue;
    current.max += ans.maxOptionScore ?? 5;
    current.count += 1;
    grouped.set(ans.category, current);
  }

  const categoryScores: CategoryScore[] = Array.from(grouped.entries()).map(([category, stats]) => {
    const pct = stats.max > 0 ? Math.round((stats.total / stats.max) * 100) : 0;
    return {
      category,
      score: stats.total,
      maxScore: stats.max,
      percentage: pct,
      questionCount: stats.count,
    };
  });

  categoryScores.sort((a, b) => a.percentage - b.percentage);

  const totalEarned = categoryScores.reduce((sum, item) => sum + item.score, 0);
  const totalPossible = categoryScores.reduce((sum, item) => sum + item.maxScore, 0);
  const overallScore = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;

  const sortedDesc = [...categoryScores].sort((a, b) => b.percentage - a.percentage);
  const strengths = sortedDesc.filter((c) => c.percentage >= 70).slice(0, 3).map((c) => c.category);
  const developmentAreas = categoryScores.slice(0, 3).map((c) => c.category);

  const focusSet = new Set<string>();
  const topicList: string[] = [];

  for (const dev of developmentAreas) {
    const area = CATEGORY_TO_MODULE_AREA[dev] || 'Leadership Psychology';
    focusSet.add(area);
    const topics = CATEGORY_TOPICS[dev] || [];
    for (const t of topics) {
      if (!topicList.includes(t)) topicList.push(t);
    }
  }

  return {
    overallScore,
    categoryScores,
    strengths: strengths.length > 0 ? strengths : [sortedDesc[0].category],
    developmentAreas,
    recommendedFocus: Array.from(focusSet),
    suggestedTopics: topicList.slice(0, 4),
  };
}

export interface CoachMatchCandidate {
  userId: string;
  fullName: string;
  coachingAreas: string[];
  expertiseAreas: string[];
  hasUpcomingAvailability: boolean;
  yearsExperience: number;
}

export interface FounderMatchContext {
  challenges: string[];
  preferredAreas: string[];
  developmentAreas: string[];
}

export interface CoachMatchResult {
  coachUserId: string;
  score: number;
  reasons: string[];
  explanation: string;
}

export function matchCoachesForFounder(
  founder: FounderMatchContext,
  coaches: CoachMatchCandidate[],
): CoachMatchResult[] {
  const devLower = founder.developmentAreas.map((d) => d.toLowerCase());
  const prefLower = founder.preferredAreas.map((p) => p.toLowerCase());
  const chalLower = founder.challenges.map((c) => c.toLowerCase());

  const results = coaches.map((coach) => {
    let score = 20; // Base compatibility for approved executive coach
    const matchedExpertise: string[] = [];
    const matchedAreas: string[] = [];
    const matchedChallenges: string[] = [];

    for (const area of coach.coachingAreas) {
      const aLower = area.toLowerCase();
      if (prefLower.some((p) => aLower.includes(p) || p.includes(aLower))) {
        score += 22;
        matchedAreas.push(area);
      }
      if (devLower.some((d) => aLower.includes(d) || d.includes(aLower))) {
        score += 18;
        if (!matchedAreas.includes(area)) matchedAreas.push(area);
      }
    }

    for (const exp of coach.expertiseAreas) {
      const eLower = exp.toLowerCase();
      if (devLower.some((d) => eLower.includes(d) || d.includes(eLower))) {
        score += 20;
        matchedExpertise.push(exp);
      } else if (chalLower.some((c) => eLower.includes(c) || c.includes(eLower))) {
        score += 15;
        matchedChallenges.push(exp);
      }
    }

    if (coach.hasUpcomingAvailability) {
      score += 15;
    }

    if (coach.yearsExperience >= 12) {
      score += 5;
    }

    const cappedScore = Math.min(99, score);
    const reasons: string[] = [];

    if (matchedAreas.length > 0) {
      reasons.push(`Focus alignment in ${matchedAreas.slice(0, 2).join(' & ')}`);
    }
    if (matchedExpertise.length > 0) {
      reasons.push(`Expertise directly addresses your assessment development areas (${matchedExpertise.slice(0, 2).join(', ')})`);
    }
    if (matchedChallenges.length > 0) {
      reasons.push(`Proven track record with ${matchedChallenges.slice(0, 2).join(', ')}`);
    }
    if (coach.hasUpcomingAvailability) {
      reasons.push('Open booking availability this week');
    }

    const explanation =
      reasons.length > 0
        ? `Recommended because ${coach.fullName} specializes in ${(matchedExpertise.length ? matchedExpertise : coach.coachingAreas).slice(0, 2).join(' and ')}, matching your development profile.`
        : `Recommended executive coach with ${coach.yearsExperience}+ years of C-suite advisory experience.`;

    return {
      coachUserId: coach.userId,
      score: cappedScore,
      reasons,
      explanation,
    };
  });

  return results.sort((a, b) => b.score - a.score);
}
