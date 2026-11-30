"use client"

import React, { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { 
  ArrowLeft, 
  CalendarDays, 
  Loader2, 
  ChefHat, 
  Sparkles, 
  ChevronRight,
  Plus,
  RefreshCw,
  Utensils,
  ShieldCheck
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useUser, useFirestore, useDoc } from '@/firebase'
import { doc, setDoc } from 'firebase/firestore'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { errorEmitter } from '@/firebase/error-emitter'
import { FirestorePermissionError } from '@/firebase/errors'

interface DayMeals {
  breakfast: string;
  lunch: string;
  dinner: string;
  snack: string;
}

interface WeeklyPlan {
  [key: string]: DayMeals;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function MealPlannerPage() {
  const { user } = useUser()
  const db = useFirestore()
  const router = useRouter()
  const { toast } = useToast()
  
  const [loading, setLoading] = useState(false)
  const [plan, setPlan] = useState<WeeklyPlan | null>(null)

  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user])
  const { data: userData } = useDoc(userDocRef)

  const planRef = useMemo(() => (db && user ? doc(db, 'mealPlans', user.uid) : null), [db, user])
  const { data: existingPlan, loading: planLoading } = useDoc(planRef)

  useEffect(() => {
    if (existingPlan && existingPlan.plan) {
      setPlan(existingPlan.plan);
    }
  }, [existingPlan]);

  const generatePlan = async () => {
    if (!user || !userData) return
    setLoading(true)

    try {
      const healthConditions = userData.healthConditions?.join(', ') || 'None';
      const mealPlanPrompt = `Create a 7-day meal plan for someone with these health conditions: ${healthConditions}. Each day needs breakfast, lunch, dinner and one snack. All meals must be safe for their conditions. Return ONLY a JSON object where keys are the 7 days of the week, and values are objects with keys breakfast, lunch, dinner, snack. Return only valid JSON.`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: mealPlanPrompt }] }],
            generationConfig: { maxOutputTokens: 8000, temperature: 0.3 }
          })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = "The AI service is currently unavailable.";
        
        try {
          const errorJson = JSON.parse(errorText);
          if (errorJson.error?.code === 503 || errorJson.error?.status === 'UNAVAILABLE') {
            errorMessage = "The AI kitchen is currently at peak capacity. Please try generating your plan again in a few moments.";
          } else {
            errorMessage = errorJson.error?.message || errorMessage;
          }
        } catch (e) {
          // Fallback to generic message if parsing fails
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("No plan generated.");

      const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const newPlan = JSON.parse(clean) as WeeklyPlan;
      
      const savePlanData = {
        uid: user.uid,
        plan: newPlan,
        generatedAt: new Date().toISOString()
      };

      if (planRef) {
        setDoc(planRef, savePlanData)
          .then(() => {
            setPlan(newPlan);
            toast({ title: "Meal Plan Ready!", description: "Your safe 7-day schedule has been created." });
          })
          .catch(async (error) => {
            const permissionError = new FirestorePermissionError({
              path: planRef.path,
              operation: 'write',
              requestResourceData: savePlanData
            });
            errorEmitter.emit('permission-error', permissionError);
          });
      }

    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: error.message || "Could not generate your meal plan.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen relative text-[#F0F4F8] pb-12 overflow-x-hidden">
      <div className="mesh-bg-premium" />
      <div className="pattern-overlay" />

      <nav className="fixed top-0 w-full z-50 glass border-b border-white/10 h-[60px] px-8 shadow-2xl">
        <div className="container mx-auto h-full flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push('/dashboard')}>
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-[0_0_20px_rgba(82,183,136,0.5)]">
              <CalendarDays size={18} />
            </div>
            <span className="font-bold text-[16px] font-headline tracking-tight">Meal Planner</span>
          </div>
          <div className="flex items-center gap-3">
             <Button variant="ghost" onClick={generatePlan} disabled={loading} className="rounded-full h-9 px-4 text-[12px] glass hover:bg-white/10 hidden md:flex">
                <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} /> Regenerate Plan
             </Button>
             <Button variant="ghost" onClick={() => router.push('/dashboard')} className="rounded-full h-9 px-4 text-[12px] glass hover:bg-white/10">
                <ArrowLeft className="mr-2" size={14} /> Back
             </Button>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 pt-24 max-w-6xl">
        {!plan ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 animate-in fade-in duration-700">
            <div className="w-24 h-24 bg-primary/10 rounded-[2.5rem] flex items-center justify-center text-primary border border-primary/20 shadow-2xl">
              <CalendarDays size={48} />
            </div>
            <div className="space-y-2">
              <h1 className="text-4xl font-bold font-headline">Generate Your Weekly Plan</h1>
              <p className="text-[#A0ADB8] max-w-md mx-auto">Get 28 personalized, health-aware meals curated just for you using AI.</p>
            </div>
            <Button onClick={generatePlan} disabled={loading} className="h-14 px-10 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-2xl text-[16px]">
              {loading ? <><Loader2 className="animate-spin mr-2" /> Generating...</> : <><Sparkles className="mr-2" /> Create My Plan</>}
            </Button>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold font-headline">Weekly Kitchen Schedule</h1>
                <p className="text-[#A0ADB8] text-[13px] flex items-center gap-2 mt-1">
                  <ShieldCheck className="text-primary" size={14} /> Personalized for your health conditions
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {userData?.healthConditions?.map((c: string) => (
                  <Badge key={c} variant="outline" className="bg-primary/5 border-primary/20 text-primary px-3 py-1 rounded-full text-[10px]">{c}</Badge>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
              {DAYS.map(day => (
                <div key={day} className="space-y-4">
                  <div className="text-center py-2 glass border-white/10 rounded-xl">
                    <span className="font-bold text-[12px] uppercase tracking-widest text-primary">{day}</span>
                  </div>
                  <div className="grid gap-3">
                    {["breakfast", "lunch", "dinner", "snack"].map(type => (
                      <Card 
                        key={`${day}-${type}`}
                        className="glass-card border-none rounded-2xl p-4 cursor-pointer group hover:bg-primary/10"
                        onClick={() => router.push(`/dashboard?q=${encodeURIComponent(plan[day][type as keyof DayMeals])}`)}
                      >
                        <div className="space-y-2">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-[#A0ADB8] group-hover:text-primary transition-colors">{type}</p>
                          <h4 className="text-[12px] font-bold text-white line-clamp-2 leading-tight group-hover:text-white">{plan[day][type as keyof DayMeals]}</h4>
                          <ChevronRight className="text-white/10 ml-auto group-hover:text-primary transition-colors" size={14} />
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
