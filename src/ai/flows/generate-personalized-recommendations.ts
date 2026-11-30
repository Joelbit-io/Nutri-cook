
'use server';
/**
 * @fileOverview A Genkit flow for generating personalized recipe recommendations.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GeneratePersonalizedRecommendationsInputSchema = z.object({
  healthConditions: z.array(z.string()),
  cookingHistory: z.array(z.object({ name: z.string(), feedback: z.string().optional() })),
  pastRatings: z.array(z.object({ recipeName: z.string(), rating: z.number() })),
});

export type GeneratePersonalizedRecommendationsInput = z.infer<typeof GeneratePersonalizedRecommendationsInputSchema>;

const RecommendedRecipeSchema = z.object({
  name: z.string(),
  description: z.string(),
  reasoning: z.string(),
});

const GeneratePersonalizedRecommendationsOutputSchema = z.object({
  recommendations: z.array(RecommendedRecipeSchema),
});

export type GeneratePersonalizedRecommendationsOutput = z.infer<typeof GeneratePersonalizedRecommendationsOutputSchema>;

export async function generatePersonalizedRecommendations(
  input: GeneratePersonalizedRecommendationsInput
): Promise<GeneratePersonalizedRecommendationsOutput> {
  return generatePersonalizedRecommendationsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generatePersonalizedRecommendationsPrompt',
  input: {schema: GeneratePersonalizedRecommendationsInputSchema},
  output: {schema: GeneratePersonalizedRecommendationsOutputSchema},
  prompt: `Recommend 3 healthy recipes based on health conditions: {{#each healthConditions}}{{this}}, {{/each}} and history. JSON output.`,
});

const generatePersonalizedRecommendationsFlow = ai.defineFlow(
  {
    name: 'generatePersonalizedRecommendationsFlow',
    inputSchema: GeneratePersonalizedRecommendationsInputSchema,
    outputSchema: GeneratePersonalizedRecommendationsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
