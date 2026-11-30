
'use server';
/**
 * @fileOverview A Genkit flow for adjusting recipes based on user health conditions.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AdjustRecipeBasedOnHealthInputSchema = z.object({
  dishName: z.string(),
  healthConditions: z.array(z.string()),
});
export type AdjustRecipeBasedOnHealthInput = z.infer<
  typeof AdjustRecipeBasedOnHealthInputSchema
>;

const IngredientSwapSchema = z.object({
  originalIngredient: z.string(),
  replacementIngredient: z.string(),
  explanation: z.string(),
});

const AdjustRecipeBasedOnHealthOutputSchema = z.object({
  adjustedRecipeName: z.string(),
  adjustedIngredients: z.array(z.string()),
  instructions: z.array(z.string()),
  ingredientSwaps: z.array(IngredientSwapSchema),
  notes: z.string().optional(),
});
export type AdjustRecipeBasedOnHealthOutput = z.infer<
  typeof AdjustRecipeBasedOnHealthOutputSchema
>;

export async function adjustRecipeBasedOnHealth(
  input: AdjustRecipeBasedOnHealthInput
): Promise<AdjustRecipeBasedOnHealthOutput> {
  return adjustRecipeBasedOnHealthFlow(input);
}

const adjustRecipePrompt = ai.definePrompt({
  name: 'adjustRecipePrompt',
  input: {schema: AdjustRecipeBasedOnHealthInputSchema},
  output: {schema: AdjustRecipeBasedOnHealthOutputSchema},
  prompt: `Adjust recipe for "{{{dishName}}}" considering: {{#each healthConditions}}{{{this}}}, {{/each}}. Return JSON format.`,
});

const adjustRecipeBasedOnHealthFlow = ai.defineFlow(
  {
    name: 'adjustRecipeBasedOnHealthFlow',
    inputSchema: AdjustRecipeBasedOnHealthInputSchema,
    outputSchema: AdjustRecipeBasedOnHealthOutputSchema,
  },
  async input => {
    const {output} = await adjustRecipePrompt(input);
    return output!;
  }
);
