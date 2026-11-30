"use client"

import React, { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { 
  ArrowLeft, 
  ChefHat, 
  Loader2, 
  UtensilsCrossed, 
  AlertTriangle,
  ChevronRight,
  Plus
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useUser, useFirestore, useDoc } from '@/firebase'
import { doc } from 'firebase/firestore'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface LeftoverRecipe {
  name: string;
  description: string;
  ingredients: string[];
  steps: string[];
  healthWarnings: string;
}

export default function LeftoverChefPage() {
  const { user } = useUser()
  const db = useFirestore()
  const router = useRouter()
  const { toast } = useToast()
  
  const [ingredientsInput, setIngredientsInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [recipes, setRecipes] = useState<LeftoverRecipe[]>([])

  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user])
  const { data: userData } = useDoc(userDocRef)

  const handleSuggest = async () => {
    if (!ingredientsInput.trim()) return
    setLoading(true)
    setRecipes([])

    try {
      const healthConditions = userData?.healthConditions?.join(', ') || 'None';
      const prompt = `I have these ingredients at home: ${ingredientsInput}. My health conditions are: ${healthConditions}. Suggest 3 recipes I can make RIGHT NOW using only these ingredients. For each recipe return ONLY a JSON array of 3 objects with keys: name, description, ingredients (array), steps (array), healthWarnings (string). Return only valid JSON.`;

      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { 
            maxOutputTokens: 8000, 
            temperature: 0.7,
            response_mime_type: "application/json"
          }
        })
      });

      if (!response.ok) throw new Error("AI failed to process ingredients");

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("No recipes found.");

      const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const results = JSON.parse(clean) as LeftoverRecipe[];
      setRecipes(results);
    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Leftover Analysis Failed",
        description: error.message || "Could not find recipes with these ingredients.",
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
              <ChefHat size={18} />
            </div>
            <span className="font-bold text-[16px] font-headline tracking-tight">Leftover Chef</span>
          </div>
          <Button variant="ghost" onClick={() => router.push('/dashboard')} className="rounded-full h-9 px-4 text-[12px] glass hover:bg-white/10">
            <ArrowLeft className="mr-2" size={14} /> Back to Dashboard
          </Button>
        </div>
      </nav>

      <main className="container mx-auto px-6 pt-24 max-w-4xl">
        <div className="text-center space-y-4 mb-12">
          <Badge className="bg-primary/20 text-primary border-primary/30 px-3 py-1 rounded-full">No Waste Kitchen</Badge>
          <h1 className="text-4xl font-bold font-headline">What's in your fridge?</h1>
          <p className="text-[#A0ADB8] max-w-md mx-auto">Enter ingredients you have, and we'll suggest safe, healthy meals you can cook right now.</p>
        </div>

        <Card className="glass border-white/10 rounded-[2.5rem] p-8 mb-12 shadow-3xl">
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-widest text-primary/80 ml-1">Ingredients List</label>
              <div className="relative group">
                <Input 
                  placeholder="e.g. Tomato, Onion, Chicken, Spinach..."
                  className="h-14 pl-6 pr-32 bg-white/5 border-white/10 rounded-2xl text-white placeholder:text-white/20 focus-visible:ring-primary/50"
                  value={ingredientsInput}
                  onChange={(e) => setIngredientsInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSuggest()}
                />
                <Button 
                  onClick={handleSuggest}
                  disabled={loading || !ingredientsInput.trim()}
                  className="absolute right-2 top-2 h-10 rounded-xl px-6 bg-primary hover:bg-primary/90 font-bold"
                >
                  {loading ? <Loader2 className="animate-spin" size={18} /> : "Cook Now"}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="text-[11px] text-[#A0ADB8] py-1.5">Common items:</span>
              {["Egg", "Potato", "Rice", "Paneer", "Dal"].map(item => (
                <button 
                  key={item} 
                  onClick={() => setIngredientsInput(prev => prev ? `${prev}, ${item}` : item)}
                  className="px-3 py-1.5 rounded-full glass border-white/10 text-[11px] hover:bg-primary/20 transition-all"
                >
                  + {item}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <div className="grid md:grid-cols-3 gap-6">
          {recipes.map((recipe, idx) => (
            <Card key={idx} className="glass-card border-none rounded-[2rem] overflow-hidden flex flex-col h-full animate-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${idx * 100}ms` }}>
              <div className="relative h-40 bg-gradient-to-br from-primary/20 to-teal-900/40 flex items-center justify-center">
                <UtensilsCrossed size={48} className="text-primary/40" />
                <div className="absolute top-4 right-4">
                  <Badge className="bg-black/40 backdrop-blur-md border-white/10">AI Suggested</Badge>
                </div>
              </div>
              <CardContent className="p-6 flex flex-col flex-1 space-y-4">
                <h3 className="text-[18px] font-bold font-headline leading-tight">{recipe.name}</h3>
                <p className="text-[12px] text-[#A0ADB8] line-clamp-3">{recipe.description}</p>
                
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex gap-2">
                  <AlertTriangle className="text-red-400 shrink-0" size={14} />
                  <p className="text-[10px] text-red-300 leading-tight">{recipe.healthWarnings}</p>
                </div>

                <div className="pt-4 mt-auto">
                  <Button 
                    className="w-full h-10 rounded-full bg-white/5 border border-white/10 hover:bg-primary hover:text-white transition-all group"
                    onClick={() => router.push(`/dashboard?q=${encodeURIComponent(recipe.name)}`)}
                  >
                    View Recipe <ChevronRight className="ml-2 group-hover:translate-x-1 transition-transform" size={14} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {!loading && recipes.length === 0 && ingredientsInput.trim() && (
          <div className="text-center py-12 space-y-4 opacity-50">
            <ChefHat size={48} className="mx-auto" />
            <p className="text-[14px]">Ready to cook? Enter your ingredients above.</p>
          </div>
        )}
      </main>
    </div>
  )
}
