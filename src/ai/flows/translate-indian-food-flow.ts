
'use server';
/**
 * @fileOverview A Genkit flow for detecting and translating Indian regional food terms to standard English.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const TranslateIndianFoodInputSchema = z.object({
  searchTerm: z.string(),
});
export type TranslateIndianFoodInput = z.infer<typeof TranslateIndianFoodInputSchema>;

const TranslateIndianFoodOutputSchema = z.object({
  translatedName: z.string(),
  detectedLanguage: z.string(),
});
export type TranslateIndianFoodOutput = z.infer<typeof TranslateIndianFoodOutputSchema>;

export async function translateIndianFood(input: TranslateIndianFoodInput): Promise<TranslateIndianFoodOutput> {
  return translateIndianFoodFlow(input);
}

const translatePrompt = ai.definePrompt({
  name: 'translateIndianFoodPrompt',
  input: { schema: TranslateIndianFoodInputSchema },
  output: { schema: TranslateIndianFoodOutputSchema },
  prompt: `Translate Indian food term "{{{searchTerm}}}" to standard English. Return JSON with translatedName and detectedLanguage.`,
});

const translateIndianFoodFlow = ai.defineFlow(
  {
    name: 'translateIndianFoodFlow',
    inputSchema: TranslateIndianFoodInputSchema,
    outputSchema: TranslateIndianFoodOutputSchema,
  },
  async (input) => {
    const { output } = await translatePrompt(input);
    return output!;
  }
);
