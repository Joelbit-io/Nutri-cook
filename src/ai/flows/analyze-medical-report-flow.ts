'use server';
/**
 * @fileOverview A Genkit flow for analyzing medical reports.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeMedicalReportInputSchema = z.object({
  medicalReportDataUri: z.string(),
});
export type AnalyzeMedicalReportInput = z.infer<typeof AnalyzeMedicalReportInputSchema>;

const AnalyzeMedicalReportOutputSchema = z.object({
  healthConditions: z.array(z.string()),
  dietaryRestrictions: z.array(z.string()),
  summary: z.string(),
});
export type AnalyzeMedicalReportOutput = z.infer<typeof AnalyzeMedicalReportOutputSchema>;

export async function analyzeMedicalReport(
  input: AnalyzeMedicalReportInput
): Promise<AnalyzeMedicalReportOutput> {
  return analyzeMedicalReportFlow(input);
}

const analyzeMedicalReportPrompt = ai.definePrompt({
  name: 'analyzeMedicalReportPrompt',
  model: 'googleai/gemini-2.5-flash',
  input: {schema: AnalyzeMedicalReportInputSchema},
  output: {schema: AnalyzeMedicalReportOutputSchema},
  prompt: `Analyze this medical report and extract health conditions and dietary restrictions. Summary required. JSON output.
  Medical Report: {{media url=medicalReportDataUri}}`,
});

const analyzeMedicalReportFlow = ai.defineFlow(
  {
    name: 'analyzeMedicalReportFlow',
    inputSchema: AnalyzeMedicalReportInputSchema,
    outputSchema: AnalyzeMedicalReportOutputSchema,
  },
  async (input) => {
    const {output} = await analyzeMedicalReportPrompt(input);
    return output!;
  }
);
