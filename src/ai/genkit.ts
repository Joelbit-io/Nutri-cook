import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: process.env.GEMINI_API_KEY || 'AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA'
    })
  ],
  model: 'googleai/gemini-1.5-flash',
});
