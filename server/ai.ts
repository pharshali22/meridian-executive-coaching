import { GoogleGenAI, Type } from '@google/genai';

export interface AiInsightInput {
  founderName: string;
  designation: string;
  overallScore: number | null;
  developmentAreas: string[];
  challenges: string[];
  activeGoals: { title: string; category: string; progress_pct: number }[];
}

export interface AiInsightOutput {
  available: boolean;
  provider: string;
  disclaimer: string;
  suggestedFocusAreas: string[];
  reflectionQuestions: string[];
  suggestedActivities: string[];
  coachingTopics: string[];
  error?: string;
}

const DISCLAIMER =
  'AI-generated preparation insights are designed to support reflection and session prep—not to replace a certified human executive coach.';

export async function generateLeadershipInsights(input: AiInsightInput): Promise<AiInsightOutput> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      available: false,
      provider: 'gemini-unconfigured',
      disclaimer: DISCLAIMER,
      suggestedFocusAreas: input.developmentAreas.length > 0 ? input.developmentAreas : ['Leadership Psychology'],
      reflectionQuestions: [
        'Which high-leverage decision this week are you holding onto that a direct report should own?',
        'Where did emotional friction slow down executive alignment in your last leadership meeting?',
      ],
      suggestedActivities: [
        'Draft a one-page decision memo before your next board or executive sync.',
        'Complete the Leadership Psychology self-regulation reflection exercise.',
      ],
      coachingTopics: [
        'Delegating ownership without losing strategic clarity',
        'Preparing crisp board updates around key risks',
      ],
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = `You are preparing structured pre-coaching reflection insights for a C-suite leader or startup founder.
Leader: ${input.founderName || 'Executive'} (${input.designation || 'Founder/CEO'})
Latest Assessment Score: ${input.overallScore !== null ? `${input.overallScore}/100` : 'Not yet completed'}
Development Areas: ${input.developmentAreas.join(', ') || 'General executive leadership'}
Stated Leadership Challenges: ${input.challenges.join(', ') || 'Scaling leadership & team alignment'}
Active Goals: ${input.activeGoals.map((g) => `${g.title} (${g.category}, ${g.progress_pct}%)`).join('; ') || 'None recorded yet'}

Provide concise, actionable, non-generic executive coaching preparation outputs tailored to Leadership Psychology, Board Navigation, and Conflict Management.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive coaching preparation assistant. Return practical, boardroom-ready items tailored to C-suite founders. Never claim to replace human coaching.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedFocusAreas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 crisp executive focus areas.',
            },
            reflectionQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 sharp executive reflection questions.',
            },
            suggestedActivities: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 concrete leadership practice activities.',
            },
            coachingTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 agenda topics to bring to a human executive coach.',
            },
          },
          required: [
            'suggestedFocusAreas',
            'reflectionQuestions',
            'suggestedActivities',
            'coachingTopics',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Partial<AiInsightOutput>;

    return {
      available: true,
      provider: 'gemini-4-hydrogen',
      disclaimer: DISCLAIMER,
      suggestedFocusAreas: parsed.suggestedFocusAreas ?? [],
      reflectionQuestions: parsed.reflectionQuestions ?? [],
      suggestedActivities: parsed.suggestedActivities ?? [],
      coachingTopics: parsed.coachingTopics ?? [],
    };
  } catch (err) {
    console.error('[Gemini AI Insight Error]', err);
    return {
      available: false,
      provider: 'gemini-unavailable',
      disclaimer: DISCLAIMER,
      suggestedFocusAreas: input.developmentAreas.length > 0 ? input.developmentAreas : ['Leadership Psychology'],
      reflectionQuestions: [
        'What conversation are you delaying with a key stakeholder or co-founder right now?',
      ],
      suggestedActivities: [
        'Review your top development area in the Coaching Modules tab before your next session.',
      ],
      coachingTopics: [
        'Executive alignment & structured conflict resolution',
      ],
      error: 'AI insight service is temporarily unavailable; displaying standard reflection prompts.',
    };
  }
}
