"use client"

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { 
  Search, 
  Loader2, 
  ChefHat, 
  User, 
  Activity, 
  LogOut, 
  Folder, 
  MoreVertical, 
  Plus, 
  Eye, 
  Trash2, 
  FileText,
  ShieldCheck,
  ChevronDown,
  Palette,
  Moon,
  Sun,
  Sparkles,
  Utensils,
  Camera,
  PieChart,
  CalendarDays,
  Bot,
  ShoppingCart,
  ClipboardList
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useUser, useFirestore, useDoc, useAuth } from '@/firebase'
import { doc, updateDoc } from 'firebase/firestore'
import { signOut } from 'firebase/auth'
import { RecipeView } from '@/components/recipe-view'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { AIChatbot } from '@/components/ai-chatbot'
import { SplashScreen } from '@/components/splash-screen'
import { errorEmitter } from '@/firebase/error-emitter'
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"

export interface RecipeIngredient {
  name: string;
  originalName?: string;
  quantity: string;
  unit: string;
  packageSize: string;
  estimatedPriceINR: number;
  isSwapped: boolean;
  swapReason?: string;
}

export interface RecipeStep {
  stepNumber: number;
  title: string;
  instruction: string;
}

export interface RecipeNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface GetComprehensiveRecipeOutput {
  correctedDishName: string;
  dishName: string;
  description: string;
  servings: number;
  cookingTime: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  youtubeSearchQuery: string;
  healthNotes?: string;
  nutrition: RecipeNutrition;
}

const POPULAR_DISHES = [
  "Chicken Biryani", "Mutton Biryani", "Paneer Butter Masala", "Dal Makhani",
  "Butter Chicken", "Masala Dosa", "Chole Bhature", "Palak Paneer",
  "Chicken Tikka Masala", "Samosa", "Aloo Gobi", "Rogan Josh",
  "Tandoori Chicken", "Gulab Jamun", "Pani Puri", "Pav Bhaji",
  "Hyderabadi Biryani", "Malai Kofta", "Chicken Korma", "Fish Curry",
  "Baingan Bharta", "Rajma Chawal", "Dhokla", "Vada Pav", "Idli Sambhar",
  "Dahi Vada", "Aloo Paratha", "Pulao", "Kadhai Paneer", "Methi Thepla",
  "Gajar Ka Halwa", "Rasgulla", "Prawn Curry", "Lassi", "Naan"
];

const FEATURE_CARDS = [
  { id: 'search', title: 'Recipe Search', desc: 'Find healthy dishes', icon: <Utensils size={24} />, gradient: 'from-orange-500 to-red-600', path: '#' },
  { id: 'leftover', title: 'Leftover Chef', desc: 'Cook with what you have', icon: <ChefHat size={24} />, gradient: 'from-green-400 to-teal-600', path: '/leftover' },
  { id: 'scanner', title: 'Food Scanner', desc: 'Scan labels for safety', icon: <Camera size={24} />, gradient: 'from-purple-500 to-pink-600', path: '/scanner' },
  { id: 'nutrition', title: 'Nutrition Info', desc: 'Calorie & macro breakdown', icon: <PieChart size={24} />, gradient: 'from-blue-500 to-cyan-400', path: '#' },
  { id: 'meal', title: 'Meal Planner', desc: 'Schedule your healthy week', icon: <CalendarDays size={24} />, gradient: 'from-yellow-400 to-orange-500', path: '/meal-planner' },
  { id: 'ai', title: 'AI Assistant', desc: 'Instant cooking advice', icon: <Bot size={24} />, gradient: 'from-indigo-500 to-purple-600', path: '#' },
  { id: 'grocery', title: 'Grocery List', desc: 'One-tap smart ordering', icon: <ShoppingCart size={24} />, gradient: 'from-teal-400 to-green-500', path: '#' },
  { id: 'doctor', title: 'Doctor Report', desc: 'Share health data', icon: <ClipboardList size={24} />, gradient: 'from-pink-500 to-red-500', path: '/doctor-report' },
];

export default function DashboardPage() {
  const { user } = useUser()
  const auth = useAuth()
  const db = useFirestore()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  
  const [showSplash, setShowSplash] = useState(false)
  const [isSplashExiting, setIsSplashExiting] = useState(false)
  const splashStartTime = useRef(0)
  const splashInitialized = useRef(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedRecipe, setSelectedRecipe] = useState<GetComprehensiveRecipeOutput | null>(null)
  const [greeting, setGreeting] = useState("Good Evening")
  const [correctedTerm, setCorrectedTerm] = useState<string | null>(null)
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
  const [previewReport, setPreviewReport] = useState<any>(null)
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [theme, setTheme] = useState('dark')
  const searchContainerRef = useRef<HTMLDivElement>(null)

  const placeholders = [
    "Try mutton biryani...",
    "Try dal tadka...",
    "Try paneer butter masala...",
    "Try chicken korma...",
    "Try healthy salad..."
  ]

  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user])
  const { data: userData, loading: userDataLoading } = useDoc(userDocRef)

  useEffect(() => {
    // Session-only Splash Logic
    let hasShown = false
    try {
      hasShown = !!sessionStorage.getItem('splash-shown')
    } catch (e) {}

    if (!hasShown && !splashInitialized.current) {
      setShowSplash(true)
      splashStartTime.current = Date.now()
      splashInitialized.current = true
    }

    const savedTheme = localStorage.getItem('app-theme') || 'dark';
    setTheme(savedTheme);
    document.documentElement.className = savedTheme;

    const hour = new Date().getHours()
    if (hour < 12) setGreeting("Good Morning")
    else if (hour < 18) setGreeting("Good Afternoon")
    else setGreeting("Good Evening")

    const pInterval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % placeholders.length)
    }, 3000)

    return () => clearInterval(pInterval)
  }, [])

  useEffect(() => {
    if (!showSplash || isSplashExiting) return

    const hideSplash = () => {
      setIsSplashExiting(true)
      setTimeout(() => {
        setShowSplash(false)
        try {
          sessionStorage.setItem('splash-shown', 'true')
        } catch (e) {}
      }, 300) // 300ms fade-out
    }

    // Maximum splash duration: 2.5s
    const maxTimer = setTimeout(hideSplash, 2500)

    // Minimum splash duration: 1.5s, but only if data is ready
    if (!userDataLoading) {
      const elapsed = Date.now() - splashStartTime.current
      const remaining = Math.max(0, 1500 - elapsed)
      const minTimer = setTimeout(hideSplash, remaining)
      return () => {
        clearTimeout(maxTimer)
        clearTimeout(minTimer)
      }
    }

    return () => clearTimeout(maxTimer)
  }, [userDataLoading, showSplash, isSplashExiting])

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    localStorage.setItem('app-theme', newTheme);
    document.documentElement.className = newTheme;
    toast({
      title: `${newTheme.charAt(0).toUpperCase() + newTheme.slice(1)} theme applied`,
      duration: 2000,
    });
  }

  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      const matches = POPULAR_DISHES.filter(dish => 
        dish.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 6);
      setFilteredSuggestions(matches);
      setShowSuggestions(true);
    } else {
      setFilteredSuggestions([]);
      setShowSuggestions(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    const dish = searchParams.get('q')
    if (dish && user) {
      handleSearch(undefined, dish)
    }
  }, [searchParams, user])

  const normalizedReports = useMemo(() => {
    if (!userData) return []
    if (userData.reports && Array.isArray(userData.reports)) return userData.reports
    if (userData.reportUploaded) {
      return [{
        id: 'legacy-report',
        name: 'Initial Medical Report.pdf',
        uploadedAt: userData.createdAt || new Date().toISOString(),
        healthConditions: userData.healthConditions || [],
        dietaryRestrictions: userData.dietaryRestrictions || [],
        summary: 'Legacy report from initial onboarding.'
      }]
    }
    return []
  }, [userData])

  const handleSearch = async (e?: React.FormEvent, term?: string) => {
    if (e) e.preventDefault()
    
    const queryTerm = (term || searchQuery).trim()
    if (!queryTerm) return
    
    setLoading(true)
    setCorrectedTerm(null)
    setShowSuggestions(false)
    setSearchQuery(queryTerm)

    try {
      const userHealthConditions = userData?.healthConditions?.join(', ') || 'None';
      
      const recipePrompt = `Return ONLY a complete valid JSON object. Correct spelling and give recipe for "${queryTerm}":
{
  "correctedDishName": "Corrected dish name",
  "dishName": "Healthy variation name",
  "description": "Short health description",
  "servings": 2,
  "cookingTime": "30 mins",
  "ingredients": [
    {
      "name": "ingredient",
      "originalName": "original if swapped",
      "quantity": "amount",
      "unit": "unit",
      "packageSize": "500g",
      "estimatedPriceINR": 100,
      "isSwapped": true,
      "swapReason": "Reason"
    }
  ],
  "steps": [
    { "stepNumber": 1, "title": "Title", "instruction": "Detail" }
  ],
  "youtubeSearchQuery": "search query",
  "healthNotes": "tips",
  "nutrition": {
    "calories": 350,
    "protein": 25,
    "carbs": 45,
    "fat": 12,
    "fiber": 8
  }
}
Health: ${userHealthConditions}. Use Indian grocery context.`;

      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ 
            parts: [{ text: recipePrompt }] 
          }],
          generationConfig: { 
            maxOutputTokens: 8000,
            temperature: 0.3,
            response_mime_type: "application/json"
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const message = errorData.error?.message || "AI Request failed";
        throw new Error(message);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) throw new Error("No recipe content generated.");
      
      const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const jsonStart = clean.indexOf('{');
      const jsonEnd = clean.lastIndexOf('}');
      
      if (jsonStart === -1 || jsonEnd === -1) throw new Error("Invalid response format from AI.");
      
      const recipe = JSON.parse(clean.substring(jsonStart, jsonEnd + 1)) as GetComprehensiveRecipeOutput;
      
      if (recipe.correctedDishName.toLowerCase() !== queryTerm.toLowerCase()) {
        setCorrectedTerm(recipe.correctedDishName);
      } else {
        setCorrectedTerm(null);
      }
      
      setSelectedRecipe(recipe)
    } catch (error: any) {
      console.error('Recipe Search Error:', error)
      toast({
        variant: "destructive",
        title: "Search failed",
        description: error.message || "The kitchen is having trouble processing your request.",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleCardClick = (card: typeof FEATURE_CARDS[0]) => {
    switch (card.id) {
      case 'search':
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'ai':
        window.dispatchEvent(new CustomEvent('open-chatbot'));
        break;
      case 'nutrition':
        if (selectedRecipe) {
          const nutritionEl = document.getElementById('nutrition-section');
          if (nutritionEl) nutritionEl.scrollIntoView({ behavior: 'smooth' });
        } else {
          toast({
            title: "Nutrition Explorer",
            description: "Search for a recipe first to view detailed nutritional analytics.",
          });
        }
        break;
      case 'grocery':
        if (selectedRecipe) {
           const groceryEl = document.getElementById('grocery-section');
           if (groceryEl) groceryEl.scrollIntoView({ behavior: 'smooth' });
        } else {
          toast({
            title: "Smart Grocery",
            description: "Select a recipe to generate your automated shopping list.",
          });
        }
        break;
      default:
        router.push(card.path);
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut(auth)
      window.location.replace('/')
    } catch (error) {
      console.error("Sign out error", error)
    }
  }

  const handleRemoveReport = (reportId: string) => {
    if (!user || !db || !userData) return;
    
    const userRef = doc(db, 'users', user.uid);
    const updatedReports = normalizedReports.filter(r => r.id !== reportId);
    
    const allConditions = new Set<string>();
    const allRestrictions = new Set<string>();
    
    updatedReports.forEach(r => {
      (r.healthConditions || []).forEach((c: string) => allConditions.add(c));
      (r.dietaryRestrictions || []).forEach((res: string) => allRestrictions.add(res));
    });

    const updateData = {
      reports: updatedReports,
      healthConditions: Array.from(allConditions),
      dietaryRestrictions: Array.from(allRestrictions),
      reportUploaded: updatedReports.length > 0
    };

    updateDoc(userRef, updateData)
      .catch(async (serverError) => {
        const permissionError = new FirestorePermissionError({
          path: userRef.path,
          operation: 'update',
          requestResourceData: updateData,
        } satisfies SecurityRuleContext);

        errorEmitter.emit('permission-error', permissionError);
      });
  };

  const getConditionColor = (condition: string) => {
    const c = condition.toLowerCase()
    if (c.includes('diabetes')) return 'bg-red-500/20 text-red-400 border-red-500/30'
    if (c.includes('hypertension')) return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
    return 'bg-primary/20 text-primary border-primary/30'
  }

  const suggestionChips = [
    { label: "🍛 Biryani", value: "Biryani" },
    { label: "🍝 Pasta", value: "Pasta" },
    { label: "🥗 Salad", value: "Salad" },
    { label: "🍗 Butter Chicken", value: "Butter Chicken" },
    { label: "🫓 Paratha", value: "Paratha" },
    { label: "🍲 Dal Tadka", value: "Dal Tadka" }
  ]

  return (
    <div className="min-h-screen relative text-[#F0F4F8] pb-12 overflow-x-hidden animate-in fade-in duration-1000">
      {showSplash && <SplashScreen isExiting={isSplashExiting} />}
      
      <div className="mesh-bg-premium" />
      <div className="pattern-overlay" />

      <nav className="fixed top-0 w-full z-50 glass border-b border-white/10 h-[60px] px-8 shadow-2xl">
        <div className="container mx-auto h-full flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setSelectedRecipe(null)}>
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-[0_0_20px_rgba(82,183,136,0.5)]">
              <ChefHat size={18} />
            </div>
            <span className="font-bold text-[16px] font-headline tracking-tight">NutriCook AI</span>
          </div>
          
          <div className="flex items-center gap-4">
            {userDataLoading ? (
              null
            ) : normalizedReports.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <div className="hidden md:flex items-center gap-3 bg-white/5 border border-white/10 rounded-full px-4 py-1.5 h-9 transition-all hover:bg-white/10 group cursor-pointer">
                    <Folder size={14} className="text-primary" />
                    <span className="text-[12px] font-medium text-[#A0ADB8] group-hover:text-white transition-colors">
                      Reports ({normalizedReports.length})
                    </span>
                    <ChevronDown size={14} className="text-[#A0ADB8]" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="glass border-white/10 rounded-2xl w-64 shadow-2xl mt-2 p-2">
                  <DropdownMenuLabel className="text-[11px] uppercase tracking-widest text-white/40 mb-1 px-3">
                    Your Documents
                  </DropdownMenuLabel>
                  <div className="max-h-[300px] overflow-y-auto no-scrollbar space-y-1">
                    {normalizedReports.map((report) => (
                      <DropdownMenuSub key={report.id}>
                        <DropdownMenuSubTrigger className="cursor-pointer focus:bg-white/10 rounded-xl transition-colors px-3 py-2">
                          <FileText size={14} className="mr-2 text-primary" />
                          <span className="text-[13px] truncate flex-1">{report.name}</span>
                        </DropdownMenuSubTrigger>
                        <DropdownMenuPortal>
                          <DropdownMenuSubContent className="glass border-white/10 rounded-xl shadow-2xl ml-2">
                            <DropdownMenuItem onClick={() => { setPreviewReport(report); setShowPreview(true); }} className="cursor-pointer focus:bg-white/10 rounded-lg">
                              <Eye size={14} className="mr-2 text-primary" />
                              <span className="text-[13px]">Preview Analysis</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRemoveReport(report.id)} className="cursor-pointer focus:bg-red-500/10 text-red-400 rounded-lg">
                              <Trash2 size={14} className="mr-2" />
                              <span className="text-[13px]">Remove Report</span>
                            </DropdownMenuItem>
                          </DropdownMenuSubContent>
                        </DropdownMenuPortal>
                      </DropdownMenuSub>
                    ))}
                  </div>
                  <DropdownMenuSeparator className="bg-white/5 my-2" />
                  <DropdownMenuItem onClick={() => router.push('/upload')} className="cursor-pointer focus:bg-primary/20 text-primary rounded-xl transition-colors px-3 py-2 font-bold">
                    <Plus size={14} className="mr-2" />
                    <span className="text-[13px]">Add Another Report</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button
                onClick={() => router.push('/upload')}
                className="bg-primary text-white rounded-lg px-4 py-2 cursor-pointer flex items-center gap-2 text-[14px] font-bold shadow-lg"
              >
                📄 Add Report
              </button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="flex items-center gap-3 cursor-pointer group ml-2">
                  <div className="text-right hidden sm:block">
                    <p className="text-[13px] font-bold text-white group-hover:text-primary transition-colors">{user?.displayName}</p>
                  </div>
                  {user?.photoURL ? (
                    <img src={user.photoURL} className="w-8 h-8 rounded-full border-2 border-primary/20 object-cover shadow-lg group-hover:border-primary transition-all" alt="Profile" />
                  ) : (
                    <div className="w-8 h-8 rounded-full border-2 border-primary/30 glass flex items-center justify-center group-hover:border-primary transition-all">
                      <User size={16} className="text-primary" />
                    </div>
                  )}
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64 glass border-white/10 rounded-3xl mt-2 shadow-2xl">
                <DropdownMenuLabel>
                  <div className="flex flex-col gap-1 py-1">
                    <p className="text-[14px] font-bold text-white">{user?.displayName}</p>
                    <p className="text-[11px] text-[#A0ADB8]">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-white/5" />
                
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer focus:bg-white/10 rounded-xl m-1 px-2 py-1.5">
                    <Palette size={14} className="mr-2 text-primary" />
                    <span className="text-[13px]">Theme</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent className="glass border-white/10 rounded-xl shadow-2xl ml-2">
                      <DropdownMenuItem onClick={() => handleThemeChange('dark')} className="cursor-pointer focus:bg-white/10 rounded-lg">
                        <Moon size={14} className="mr-2" />
                        <span className="text-[13px]">Dark Mode</span>
                        {theme === 'dark' && <ShieldCheck size={12} className="ml-auto text-primary" />}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleThemeChange('light')} className="cursor-pointer focus:bg-white/10 rounded-lg">
                        <Sun size={14} className="mr-2" />
                        <span className="text-[13px]">Light Mode</span>
                        {theme === 'light' && <ShieldCheck size={12} className="ml-auto text-primary" />}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleThemeChange('colorful')} className="cursor-pointer focus:bg-white/10 rounded-lg">
                        <Sparkles size={14} className="mr-2" />
                        <span className="text-[13px]">Colorful</span>
                        {theme === 'colorful' && <ShieldCheck size={12} className="ml-auto text-primary" />}
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>

                <DropdownMenuSeparator className="bg-white/5" />
                <DropdownMenuItem onClick={handleSignOut} className="focus:bg-red-500/10 cursor-pointer rounded-xl text-red-400 m-1">
                  <LogOut size={14} className="mr-2" />
                  <span className="text-[13px]">Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 pt-16 pb-[60px] relative z-10">
        {!selectedRecipe ? (
          <>
            <div className="text-center py-12 space-y-6">
              <h1 className="text-[32px] font-bold font-headline leading-tight">
                {greeting}, <span className="text-gradient-gold">{user?.displayName?.split(' ')[0]}</span> 👋
              </h1>
              <div className="flex flex-wrap gap-3 justify-center">
                {userData?.healthConditions?.map((c: string) => (
                  <Badge key={c} className={cn("px-4 py-1.5 border rounded-full text-[11px] font-bold capitalize", getConditionColor(c))}>
                    {c}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="max-w-2xl mx-auto mb-12 space-y-8" ref={searchContainerRef}>
              <div className="search-glow-border group relative">
                <form onSubmit={handleSearch} className="relative flex items-center bg-[#0A1628] rounded-full overflow-hidden h-[60px]">
                  <div className="absolute left-6 text-primary/60">
                    <Search size={22} />
                  </div>
                  <Input 
                    placeholder=""
                    className="h-full pl-14 pr-40 bg-transparent border-none text-[14px] focus-visible:ring-0 text-white"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => { if (filteredSuggestions.length > 0) setShowSuggestions(true); }}
                  />
                  {!searchQuery && (
                    <div className="absolute left-14 pointer-events-none h-[20px] flex items-center">
                      <p className="text-[#A0ADB8]/50 text-[14px]" key={placeholderIndex}>
                        {placeholders[placeholderIndex]}
                      </p>
                    </div>
                  )}
                  <Button type="submit" className="absolute right-1.5 top-1.5 h-[50px] px-8 rounded-full font-bold text-[13px] bg-gradient-to-r from-primary to-[#2D6A4F] text-primary-foreground" disabled={loading}>
                    {loading ? <Loader2 className="animate-spin" size={18} /> : "Search"}
                  </Button>
                </form>

                {showSuggestions && filteredSuggestions.length > 0 && (
                  <div className="absolute top-[65px] left-0 right-0 glass border border-white/10 rounded-2xl overflow-hidden z-[100] shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200">
                    {filteredSuggestions.map((suggestion) => (
                      <div 
                        key={suggestion} 
                        className="px-6 py-3 text-[13px] text-white hover:bg-white/5 cursor-pointer flex items-center gap-3 transition-colors border-b border-white/5 last:border-none"
                        onClick={() => handleSearch(undefined, suggestion)}
                      >
                        <Search size={14} className="text-primary/60" />
                        {suggestion}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="flex overflow-x-auto no-scrollbar justify-start sm:justify-center gap-4 py-2">
                {suggestionChips.map((chip) => (
                  <Button key={chip.value} variant="outline" className="rounded-full min-w-fit h-11 px-6 glass-card border-white/10 text-[#F0F4F8] text-[12px] font-bold" onClick={() => handleSearch(undefined, chip.value)}>
                    {chip.label}
                  </Button>
                ))}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
                {FEATURE_CARDS.map((card) => (
                  <div 
                    key={card.id}
                    onClick={() => handleCardClick(card)}
                    className={cn(
                      "relative p-6 rounded-[2.5rem] bg-gradient-to-br transition-all duration-300 cursor-pointer hover:-translate-y-2 hover:shadow-2xl group overflow-hidden border border-white/5",
                      card.gradient
                    )}
                  >
                    <div className="absolute -right-4 -bottom-4 text-[80px] opacity-10 group-hover:scale-110 transition-transform pointer-events-none">
                      {card.icon}
                    </div>
                    <div className="relative z-10 flex flex-col gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">
                        {card.icon}
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-bold text-white text-[15px] leading-tight">{card.title}</h3>
                        <p className="text-white/70 text-[10px] leading-relaxed font-medium">{card.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-6">
            {correctedTerm && (
              <div className="max-w-4xl mx-auto px-6 mb-4">
                <div className="glass border border-primary/20 bg-primary/5 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-[#A0ADB8]">Did you mean:</span>
                    <button 
                      onClick={() => handleSearch(undefined, correctedTerm)}
                      className="text-primary font-bold text-[14px] hover:underline"
                    >
                      {correctedTerm}
                    </button>
                  </div>
                  <Badge variant="outline" className="text-[10px] border-primary/20 text-primary">Spelling Corrected</Badge>
                </div>
              </div>
            )}
            <RecipeView 
              recipeData={selectedRecipe} 
              correctedTerm={correctedTerm} 
              userData={userData} 
              onBack={() => { setSelectedRecipe(null); setCorrectedTerm(null); }} 
            />
          </div>
        )}
      </main>

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="glass border-white/10 rounded-[2.5rem] p-8 max-w-md shadow-3xl text-white">
          <DialogHeader className="items-center text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4 border border-primary/20">
              <ShieldCheck className="text-primary" size={32} />
            </div>
            <DialogTitle className="text-[20px] font-bold font-headline">Report Analysis</DialogTitle>
            <DialogDescription className="text-[#A0ADB8] text-[13px] mt-2">
              {previewReport?.name || "Extracted health profile"}
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-8 space-y-6">
            {previewReport?.summary && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-primary/80 ml-1">Summary</p>
                <p className="text-[13px] text-[#F0F4F8] leading-relaxed bg-white/5 p-4 rounded-2xl border border-white/10">
                  {previewReport.summary}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary/80 ml-1">Conditions in this report</p>
              <div className="flex flex-wrap gap-2">
                {(previewReport?.healthConditions || []).map((c: string) => (
                  <Badge key={c} className={cn("px-3 py-1.5 border rounded-full text-[12px] font-bold capitalize", getConditionColor(c))}>
                    {c}
                  </Badge>
                ))}
                {(!previewReport?.healthConditions || previewReport.healthConditions.length === 0) && (
                  <p className="text-[13px] text-[#A0ADB8] italic px-1">No conditions listed.</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary/80 ml-1">Dietary Restrictions</p>
              <div className="flex flex-wrap gap-2">
                {(previewReport?.dietaryRestrictions || []).map((r: string) => (
                  <Badge key={r} variant="outline" className="px-3 py-1.5 border-white/10 bg-white/5 text-white text-[12px] font-medium rounded-full">
                    {r}
                  </Badge>
                ))}
                {(!previewReport?.dietaryRestrictions || previewReport.dietaryRestrictions.length === 0) && (
                  <p className="text-[13px] text-[#A0ADB8] italic px-1">No restrictions listed.</p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/5">
            <Button onClick={() => { setShowPreview(false); setPreviewReport(null); }} className="w-full h-11 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-[13px] shadow-xl">
              Close Preview
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AIChatbot onSearch={(term) => handleSearch(undefined, term)} />
    </div>
  )
}
