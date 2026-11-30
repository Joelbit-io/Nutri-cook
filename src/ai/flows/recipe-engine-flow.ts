
'use server';
/**
 * Optimized recipe engine flow using direct Gemini API calls.
 * Uses gemini-1.5-flash for maximum performance and stability.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const IngredientSchema = z.object({
  name: z.string(),
  originalName: z.string().optional(),
  quantity: z.string(),
  unit: z.string(),
  packageSize: z.string(),
  estimatedPriceINR: z.number(),
  isSwapped: z.boolean(),
  swapReason: z.string().optional(),
});

const RecipeStepSchema = z.object({
  stepNumber: z.number(),
  title: z.string(),
  instruction: z.string(),
});

const GetComprehensiveRecipeInputSchema = z.object({
  searchTerm: z.string(),
  healthConditions: z.array(z.string()),
});
export type GetComprehensiveRecipeInput = z.infer<typeof GetComprehensiveRecipeInputSchema>;

const GetComprehensiveRecipeOutputSchema = z.object({
  correctedDishName: z.string(),
  dishName: z.string(),
  description: z.string(),
  servings: z.number(),
  cookingTime: z.string(),
  ingredients: z.array(IngredientSchema),
  steps: z.array(RecipeStepSchema),
  youtubeSearchQuery: z.string(),
  healthNotes: z.string().optional(),
});
export type GetComprehensiveRecipeOutput = z.infer<typeof GetComprehensiveRecipeOutputSchema>;

async function callGemini(prompt: string) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error('Gemini API key is not configured');
  }

  const url = `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          response_mime_type: "application/json",
        }
      })
    });
  } catch (fetchError: any) {
    console.error('Fetch to Gemini failed:', fetchError);
    throw new Error('Network error connecting to AI service');
  }

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    const message = errorJson.error?.message || response.statusText;
    throw new Error(`AI service error: ${message}`);
  }

  const responseData = await response.json();
  const content = responseData?.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!content) throw new Error('Empty response from AI');

  try {
    return JSON.parse(content);
  } catch (parseError) {
    console.error('Failed to parse model output:', content);
    throw new Error('Invalid recipe format received from AI.');
  }
}

export async function getComprehensiveRecipe(input: GetComprehensiveRecipeInput): Promise<GetComprehensiveRecipeOutput> {
  return getComprehensiveRecipeFlow(input);
}

const getComprehensiveRecipeFlow = ai.defineFlow(
  {
    name: 'getComprehensiveRecipeFlow',
    inputSchema: GetComprehensiveRecipeInputSchema,
    outputSchema: GetComprehensiveRecipeOutputSchema,
  },
  async (input) => {
    if (!input.searchTerm.trim()) throw new Error('Search term cannot be empty');

    const combinedPrompt = `Task: Generate a healthy recipe.
    Input Search Term: "${input.searchTerm}"
    Health Conditions: ${input.healthConditions.join(', ') || 'None'}
    Return JSON format only.`;

    return await callGemini(combinedPrompt);
  }
);
