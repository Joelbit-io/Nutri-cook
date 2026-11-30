import { config } from 'dotenv';
config();

import '@/ai/flows/adjust-recipe-based-on-health.ts';
import '@/ai/flows/analyze-medical-report-flow.ts';
import '@/ai/flows/translate-indian-food-flow.ts';
import '@/ai/flows/recipe-engine-flow.ts';
// Chat Assistant functionality removed
