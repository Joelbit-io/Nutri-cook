
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  ArrowLeft, 
  ShoppingBag, 
  ChefHat, 
  Play, 
  CheckCircle2, 
  Star, 
  ChevronRight, 
  Heart, 
  Activity, 
  Minus, 
  Plus, 
  RotateCcw, 
  Clock,
  Timer,
  Trophy,
  ArrowRight,
  Youtube,
  ExternalLink,
  Users,
  PieChart as PieChartIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GetComprehensiveRecipeOutput } from '@/app/dashboard/page';
import { useUser, useFirestore } from '@/firebase';
import { collection, addDoc, serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from 'recharts';

interface RecipeViewProps {
  recipeData: GetComprehensiveRecipeOutput;
  correctedTerm: string | null;
  onBack: () => void;
  userData: any;
}

const YT_API_KEY = "AIzaSyBHTeagGO1y1WGgLQrZ-oe9Xj0QlzNabXQ";

function getGlowColor(name: string) {
  const n = name.toLowerCase();
  if (n.includes('tomato') || n.includes('chilli') || n.includes('red pepper') || n.includes('red')) return '255, 107, 107';
  if (n.includes('spinach') || n.includes('coriander') || n.includes('mint') || n.includes('curry') || n.includes('green') || n.includes('keerai') || n.includes('palak')) return '82, 183, 136';
  if (n.includes('turmeric') || n.includes('ginger') || n.includes('saffron') || n.includes('corn') || n.includes('haldi')) return '244, 162, 97';
  if (n.includes('garlic') || n.includes('onion') || n.includes('potato') || n.includes('rice') || n.includes('flour') || n.includes('wheat') || n.includes('atta') || n.includes('maida') || n.includes('aloo') || n.includes('pyaz')) return '233, 196, 106';
  if (n.includes('chicken') || n.includes('mutton') || n.includes('lamb') || n.includes('beef') || n.includes('fish') || n.includes('prawn') || n.includes('meat') || n.includes('murgh') || n.includes('gosht') || n.includes('meen')) return '212, 165, 165';
  if (n.includes('milk') || n.includes('cream') || n.includes('yogurt') || n.includes('paneer') || n.includes('cheese') || n.includes('butter') || n.includes('dahi') || n.includes('makkhan')) return '184, 212, 232';
  if (n.includes('oil') || n.includes('ghee') || n.includes('tel')) return '255, 209, 102';
  return '139, 157, 195';
}

const FALLBACK_MAP: Record<string, string> = {
  "oregano": "Oregano", "basil": "Basil", "chicken": "Chicken", "beef": "Beef", "mutton": "Lamb", "lamb": "Lamb", "rice": "Rice", "onion": "Onion", "tomato": "Tomatoes", "garlic": "Garlic", "ginger": "Ginger", "oil": "Sunflower-Oil", "olive oil": "Olive-Oil", "butter": "Butter", "milk": "Milk", "egg": "Egg", "flour": "Flour", "sugar": "Sugar", "salt": "Salt", "pepper": "Pepper", "turmeric": "Turmeric", "cumin": "Cumin", "coriander": "Coriander", "cardamom": "Cardamon", "cinnamon": "Cinnamon", "cloves": "Cloves", "bay leaf": "Bay-Leaf", "yogurt": "Yogurt", "cream": "Double-Cream", "cheese": "Cheddar-Cheese", "spinach": "Spinach", "potato": "Potatoes", "carrot": "Carrots", "peas": "Peas", "lemon": "Lemon", "chili": "Red-Chilli", "paprika": "Paprika", "saffron": "Saffron", "cashew": "Cashews", "almond": "Almonds", "coconut": "Coconut-Cream", "paneer": "Cheese", "ghee": "Butter", "mustard": "Mustard-Seeds"
};

const getEmoji = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes('chicken') || n.includes('mutton') || n.includes('lamb') || n.includes('beef') || n.includes('fish') || n.includes('prawn') || n.includes('meat') || n.includes('egg') || n.includes('murgh') || n.includes('gosht') || n.includes('meen')) return '🍗';
  if (n.includes('tomato') || n.includes('onion') || n.includes('garlic') || n.includes('ginger') || n.includes('spinach') || n.includes('potato') || n.includes('carrot') || n.includes('peas') || n.includes('cauliflower') || n.includes('okra') || n.includes('brinjal') || n.includes('veg')) return '🥦';
  if (n.includes('pepper') || n.includes('chili') || n.includes('turmeric') || n.includes('cumin') || n.includes('coriander') || n.includes('salt') || n.includes('sugar') || n.includes('spice') || n.includes('masala')) return '🌶️';
  if (n.includes('milk') || n.includes('cream') || n.includes('yogurt') || n.includes('paneer') || n.includes('cheese') || n.includes('butter') || n.includes('dahi') || n.includes('ghee')) return '🥛';
  if (n.includes('rice') || n.includes('flour') || n.includes('wheat') || n.includes('bread') || n.includes('atta') || n.includes('maida')) return '🌾';
  if (n.includes('oil') || n.includes('ghee') || n.includes('tel')) return '🫙';
  return '🥄';
};

const cleanIngredientName = (name: string) => {
  const lower = name.toLowerCase();
  for (const key in FALLBACK_MAP) { if (lower.includes(key)) return FALLBACK_MAP[key]; }
  const adjectives = ['dried', 'fresh', 'boneless', 'skinless', 'plain', 'ground', 'powder', 'chopped', 'sliced', 'large', 'small', 'medium'];
  const words = lower.split(' ').filter(w => !adjectives.includes(w));
  const main = words[0] || name;
  return main.charAt(0).toUpperCase() + main.slice(1);
};

const scaleQuantity = (quantity: string, factor: number) => {
  if (factor === 1) return quantity;
  const numRegex = /(\d+(\.\d+)?)/g;
  return quantity.replace(numRegex, (match) => {
    const num = parseFloat(match);
    const scaled = num * factor;
    return parseFloat(scaled.toFixed(2)).toString();
  });
};

function IngredientImage({ name, glowColor }: { name: string; glowColor: string }) {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cleaned = cleanIngredientName(name);
    const slug = cleaned.toLowerCase().replace(/\s+/g, '-');
    const sources = [
      `https://www.themealdb.com/images/ingredients/${cleaned}-Small.png`,
      `https://spoonacular.com/cdn/ingredients_100x100/${slug}.jpg`,
      `https://static.openfoodfacts.org/images/ingredients/${slug}.jpg`
    ];
    let currentIndex = 0;
    const tryLoad = (index: number) => {
      if (index >= sources.length) { setFailed(true); return; }
      const img = new globalThis.Image();
      img.onload = () => setImgUrl(sources[index]);
      img.onerror = () => tryLoad(index + 1);
      img.src = sources[index];
    };
    tryLoad(0);
  }, [name]);

  if (failed) {
    return (
      <div className="w-[70px] h-[70px] rounded-xl flex items-center justify-center text-3xl border-2 shrink-0 transition-all" style={{ backgroundColor: `rgba(${glowColor}, 0.2)`, borderColor: `rgba(${glowColor}, 0.5)`, boxShadow: `0 0 12px rgba(${glowColor}, 0.3)` }}>
        {getEmoji(name)}
      </div>
    );
  }
  if (!imgUrl) return <div className="w-[70px] h-[70px] rounded-xl animate-pulse shrink-0" style={{ backgroundColor: `rgba(${glowColor}, 0.1)` }} />;
  return <img src={imgUrl} alt={name} className="w-[70px] h-[70px] rounded-xl object-cover border-2 shrink-0 transition-all" style={{ borderColor: `rgba(${glowColor}, 0.5)`, boxShadow: `0 0 12px rgba(${glowColor}, 0.3)` }} />;
}

export function RecipeView({ recipeData, correctedTerm, onBack, userData }: RecipeViewProps) {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const [step, setStep] = useState<number>(0);
  const [cookingStep, setCookingStep] = useState(0);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [dishImage, setDishImage] = useState<string | null>(null);
  const [uncheckedItems, setUncheckedItems] = useState<number[]>([]);
  const [orderQuantities, setOrderQuantities] = useState<Record<number, number>>({});
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlatformPrice, setSelectedPlatformPrice] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);
  const [videoLanguage, setVideoLanguage] = useState<'en' | 'hi'>('en');
  const [servings, setServings] = useState(recipeData.servings || 2);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const baseServings = recipeData.servings || 2;
  const scalingFactor = servings / baseServings;
  const ingredients = recipeData.ingredients;
  const instructions = recipeData.steps;

  // Track Nutrition History
  useEffect(() => {
    if (user && db && recipeData.nutrition) {
      const nutritionId = `${user.uid}_${Date.now()}`;
      const nutritionRef = doc(db, 'nutritionHistory', nutritionId);
      const nutritionData = {
        uid: user.uid,
        dishName: recipeData.dishName,
        calories: recipeData.nutrition.calories || 0,
        protein: recipeData.nutrition.protein || 0,
        carbs: recipeData.nutrition.carbs || 0,
        fat: recipeData.nutrition.fat || 0,
        fiber: recipeData.nutrition.fiber || 0,
        cookedAt: new Date().toISOString()
      };

      setDoc(nutritionRef, nutritionData).catch(async (error) => {
        const permissionError = new FirestorePermissionError({
          path: nutritionRef.path,
          operation: 'write',
          requestResourceData: nutritionData
        });
        errorEmitter.emit('permission-error', permissionError);
      });
    }
  }, [recipeData.dishName, user, db]);

  useEffect(() => {
    const fetchDishImage = async () => {
      try {
        const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(recipeData.dishName)}`);
        const data = await res.json();
        if (data.meals && data.meals[0].strMealThumb) { setDishImage(data.meals[0].strMealThumb); }
        else { setDishImage(`https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=800&auto=format&fit=crop`); }
      } catch (e) { setDishImage(`https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=800&auto=format&fit=crop`); }
    };
    fetchDishImage();
  }, [recipeData.dishName]);

  useEffect(() => {
    if (step === 2) {
      const fetchVideo = async (query: string, isFallback = false) => {
        setIsLoadingVideo(true);
        try {
          const response = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=1&relevanceLanguage=${videoLanguage}&videoCategoryId=26&key=${YT_API_KEY}`);
          const data = await response.json();
          
          if (data.items && data.items.length > 0) {
            setVideoId(data.items[0].id.videoId);
          } else if (!isFallback && videoLanguage === 'en') {
            fetchVideo(`${recipeData.dishName} recipe`, true);
          } else {
            setVideoId(null);
          }
        } catch (err) {
          console.error("YouTube API error:", err);
          setVideoId(null);
        } finally {
          setIsLoadingVideo(false);
        }
      };

      const primaryQuery = videoLanguage === 'en' 
        ? `${recipeData.dishName} recipe cooking`
        : `${recipeData.dishName} recipe hindi me kaise banaye`;
      
      fetchVideo(primaryQuery);
    }
  }, [step, videoLanguage, recipeData.dishName]);

  useEffect(() => {
    if (ingredients.length > 0) {
      const initial: Record<number, number> = {};
      ingredients.forEach((_, i) => initial[i] = 1);
      setOrderQuantities(initial);
    }
  }, [ingredients]);

  useEffect(() => {
    if (isTimerRunning && timeLeft !== null && timeLeft > 0) {
      timerRef.current = setInterval(() => { setTimeLeft(prev => (prev !== null ? prev - 1 : null)); }, 1000);
    } else if (timeLeft === 0) {
      setIsTimerRunning(false);
      if (timerRef.current) clearInterval(timerRef.current);
      toast({ title: "Timer Finished!", description: "Time to move to the next step!" });
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isTimerRunning, timeLeft, toast]);

  const detectTime = (text: string) => {
    const match = text.match(/(\d+)\s*(min|minute|mins)/i);
    return match ? parseInt(match[1]) : null;
  };

  const handleStartTimer = (mins: number) => {
    setTimeLeft(mins * 60);
    setIsTimerRunning(true);
  };

  const handleFinishCooking = async () => {
    if (!user || !db) return;
    const historyId = `${user.uid}_${Date.now()}`;
    const historyRef = doc(db, 'cookingHistory', historyId);
    const data = {
      userId: user.uid,
      dishName: recipeData.dishName,
      cookedAt: new Date().toISOString(),
      rating,
      feedback,
      ingredientsUsed: ingredients.map(ing => `${scaleQuantity(ing.name, scalingFactor)} (${ing.quantity} ${ing.unit})`)
    };
    setDoc(historyRef, data).then(() => {
      toast({ title: "Cooking Saved!", description: "History updated successfully." });
      onBack();
    }).catch(async (error) => {
      const permissionError = new FirestorePermissionError({ path: 'cookingHistory', operation: 'write', requestResourceData: data });
      errorEmitter.emit('permission-error', permissionError);
    });
  };

  const toggleItem = (index: number) => { setUncheckedItems(prev => prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]); };
  const adjustQty = (index: number, delta: number) => { setOrderQuantities(prev => ({ ...prev, [index]: Math.max(0, (prev[index] || 0) + delta) })); };
  const restoreAll = () => { setUncheckedItems([]); const restored: Record<number, number> = {}; ingredients.forEach((_, i) => restored[i] = 1); setOrderQuantities(restored); };

  const totalCost = useMemo(() => {
    return ingredients.reduce((acc, item, i) => {
      if (uncheckedItems.includes(i)) return acc;
      return acc + (item.estimatedPriceINR * (orderQuantities[i] || 0));
    }, 0);
  }, [ingredients, uncheckedItems, orderQuantities]);

  const totalItems = ingredients.filter((_, i) => !uncheckedItems.includes(i)).length;

  const nutritionData = useMemo(() => {
    if (!recipeData.nutrition) return [];
    return [
      { name: 'Protein', value: recipeData.nutrition.protein, color: '#52B788' },
      { name: 'Carbs', value: recipeData.nutrition.carbs, color: '#F4A261' },
      { name: 'Fat', value: recipeData.nutrition.fat, color: '#E9C46A' },
      { name: 'Fiber', value: recipeData.nutrition.fiber, color: '#2D6A4F' }
    ];
  }, [recipeData.nutrition]);

  const platforms = useMemo(() => {
    const all = [
      { id: 'blinkit', name: 'Blinkit', subtitle: 'Quick Commerce', logo: 'https://logo.clearbit.com/blinkit.com', price: Math.round(totalCost * 1.08), time: '10 mins', color: '#FFD700', glow: 'rgba(255, 215, 0, 0.08)', fastest: true, url: `https://blinkit.com/s/?q=${encodeURIComponent(ingredients.filter((_, i) => !uncheckedItems.includes(i)).map(ing => ing.name).join(' '))}` },
      { id: 'instamart', name: 'Instamart', subtitle: 'by Swiggy', logo: 'https://logo.clearbit.com/swiggy.com', price: Math.round(totalCost * 1.10), time: '15 mins', color: '#FF6B35', glow: 'rgba(255, 107, 53, 0.08)', fastest: false, url: `https://www.swiggy.com/instamart` },
      { id: 'zepto', name: 'Zepto', subtitle: '10 Minute Delivery', logo: 'https://logo.clearbit.com/zeptonow.com', price: Math.round(totalCost * 1.06), time: '10 mins', color: '#4A90D9', glow: 'rgba(74, 144, 217, 0.08)', fastest: true, url: `https://www.zeptonow.com` },
      { id: 'kirana', name: 'Kirana Store', subtitle: 'via WhatsApp', logo: 'https://logo.clearbit.com/whatsapp.com', price: totalCost, time: 'You Decide', color: '#25D366', glow: 'rgba(37, 211, 102, 0.08)', fastest: false, isKirana: true }
    ];
    const minPrice = Math.min(...all.map(p => p.price));
    return all.map(p => ({ ...p, isBestPrice: p.price === minPrice }));
  }, [totalCost, ingredients, uncheckedItems]);

  const handlePlatformOrder = (platform: any) => {
    setSelectedPlatformPrice(platform.price);
    if (platform.isKirana) {
      const selectedIngredients = ingredients.filter((_, i) => !uncheckedItems.includes(i));
      const listStr = selectedIngredients.map((ing, i) => `${i + 1}. ${ing.name} - ${scaleQuantity(ing.quantity, scalingFactor)} ${ing.unit} (${ing.packageSize}) x ${orderQuantities[ingredients.indexOf(ing)]}`).join('%0A');
      const message = `🛒 Grocery List for ${recipeData.dishName}%0A%0A${listStr}%0A%0A💰 Total: ₹${platform.price}%0A%0ASent from NutriCook AI 🍽️`;
      window.open(`https://wa.me/?text=${message}`, '_blank');
    } else { window.open(platform.url, '_blank'); }
    setShowPaymentDialog(true);
  };

  const currentStepData = instructions[cookingStep];
  const detectedTimerValue = currentStepData ? detectTime(currentStepData.instruction) : null;

  return (
    <div className="max-w-4xl mx-auto animate-in fade-in duration-700 pb-[100px] relative z-10 text-[14px]">
      {dishImage && (
        <div className="fixed inset-0 pointer-events-none transition-opacity duration-1000" style={{ backgroundImage: `url(${dishImage})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(20px) brightness(0.3) saturate(1.4)', transform: 'scale(1.1)', zIndex: 0 }} />
      )}

      {step === 0 && (
        <>
          <div className="flex flex-col gap-2 mb-4 relative z-10 px-6">
            <Button variant="ghost" onClick={onBack} className="w-fit h-8 rounded-full glass hover:bg-white/10 text-[#F0F4F8] text-[12px] px-4">
              <ArrowLeft className="mr-2" size={12} /> Back
            </Button>
            {correctedTerm && correctedTerm.toLowerCase() !== recipeData.dishName.toLowerCase() && (
              <p className="text-primary text-[12px] italic">Showing results for "{correctedTerm}"</p>
            )}
          </div>
          <div className="space-y-6 relative z-10 px-6 pb-12">
            <div className="relative w-full h-[200px] rounded-[20px] overflow-hidden shadow-2xl group border border-white/10">
              {dishImage && <img src={dishImage} alt={recipeData.dishName} className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />}
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/40 to-transparent flex items-center p-8">
                <div className="max-w-md space-y-2">
                  <h1 className="text-[20px] font-bold font-headline text-white drop-shadow-lg">{recipeData.dishName}</h1>
                  <div className="flex gap-4 text-[12px] text-white/80 font-medium">
                    <span className="flex items-center gap-1.5 bg-black/40 px-3 py-1 rounded-full backdrop-blur-md border border-white/10"><Clock size={14} className="text-primary" /> {recipeData.cookingTime}</span>
                    <span className="flex items-center gap-1.5 bg-black/40 px-3 py-1 rounded-full backdrop-blur-md border border-white/10"><Users size={14} className="text-primary" /> {servings} Servings</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="grid md:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Badge className="bg-primary/20 text-primary border-primary/30 px-3 py-1 rounded-full text-[13px] font-bold tracking-tight">Tailored for your recipe</Badge>
                  <div className="flex flex-wrap gap-1.5">{userData?.healthConditions?.map((c: string) => (<Badge key={c} variant="outline" className="px-2 py-0.5 border-primary/30 bg-primary/5 text-primary capitalize text-[11px] rounded-full">{c}</Badge>))}</div>
                  <p className="text-[#A0ADB8] text-[13px] font-light leading-relaxed">{recipeData.description}</p>
                </div>
                
                {/* Nutrition Chart Section */}
                <Card id="nutrition-section" className="glass-card border-none rounded-[20px] p-5 shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-[15px] font-bold flex items-center gap-2 text-white"><PieChartIcon className="text-primary" size={16} /> Nutrition per serving</h3>
                    <Badge variant="secondary" className="bg-primary/10 text-primary">{recipeData.nutrition?.calories} kcal</Badge>
                  </div>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={nutritionData} layout="vertical" margin={{ left: -20, right: 20 }}>
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" stroke="#A0ADB8" fontSize={11} width={60} />
                        <RechartsTooltip 
                          contentStyle={{ backgroundColor: '#0A1628', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                          itemStyle={{ color: '#fff', fontSize: '11px' }}
                        />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={12}>
                          {nutritionData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <div className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-2xl">
                  <span className="text-white text-[13px]">👥 Servings:</span>
                  <div className="flex items-center gap-4">
                    <button onClick={() => setServings(Math.max(1, servings - 1))} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20">−</button>
                    <span className="text-white font-bold text-[16px] min-w-[20px] text-center">{servings}</span>
                    <button onClick={() => setServings(Math.min(20, servings + 1))} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20">+</button>
                  </div>
                </div>

                <Card className="glass-card border-none rounded-[20px] p-5 shadow-2xl">
                  <h3 className="text-[15px] font-bold mb-3 flex items-center gap-2 text-white"><Activity className="text-primary" size={16} /> Health Swaps</h3>
                  <div className="space-y-2">
                    {ingredients.filter(ing => ing.isSwapped).map((swap, i) => (
                      <div key={i} className="glass bg-white/5 p-3 rounded-xl border-white/5">
                        <div className="flex items-center gap-2 mb-1"><span className="text-[12px] font-bold text-secondary line-through opacity-70">{swap.originalName}</span><ChevronRight className="text-[#A0ADB8]" size={10} /><span className="text-[12px] font-bold text-primary">{swap.name}</span></div>
                        <p className="text-[11px] text-[#A0ADB8] leading-tight italic">"{swap.swapReason}"</p>
                      </div>
                    ))}
                    {ingredients.filter(ing => ing.isSwapped).length === 0 && <p className="text-[12px] text-[#A0ADB8] italic">Perfectly healthy as is.</p>}
                  </div>
                </Card>
              </div>
              <Card id="grocery-section" className="glass-card rounded-[20px] border-none p-5">
                <h3 className="text-[15px] font-bold mb-4 flex items-center gap-2 text-white"><ShoppingBag className="text-primary" size={18} /> Ingredients List</h3>
                <ul className="space-y-2">
                  {ingredients.slice(0, 8).map((ing, i) => (<li key={i} className="text-[#A0ADB8] flex gap-2 items-start group"><div className="w-1 h-1 rounded-full bg-primary mt-2 shrink-0"></div><span className="text-[13px] group-hover:text-white transition-colors">{scaleQuantity(ing.quantity, scalingFactor)} {ing.unit} {ing.name}</span></li>))}
                  {ingredients.length > 8 && <li className="text-primary text-[12px] font-bold">+ {ingredients.length - 8} more</li>}
                </ul>
                <Button className="w-full mt-6 h-10 rounded-full text-[13px] font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-2xl" onClick={() => setStep(1)}>Manage Groceries <ChevronRight className="ml-2" size={16} /></Button>
              </Card>
            </div>
          </div>
        </>
      )}

      {step === 1 && (
        <div className="fixed top-[60px] bottom-[65px] left-0 right-0 overflow-y-auto px-6 py-8 z-40">
          <div className="max-w-4xl mx-auto flex flex-col items-center">
            <div className="w-[80%] mb-6 flex flex-col gap-3">
              <Button variant="ghost" onClick={() => setStep(0)} className="h-8 w-fit rounded-full glass hover:bg-white/10 text-[#F0F4F8] text-[12px] px-4"><ArrowLeft className="mr-2" size={12} /> Back to Recipe</Button>
              <div className="flex justify-between items-end"><h2 className="text-[18px] font-bold font-headline text-white tracking-tight">Grocery List</h2><Button variant="ghost" className="h-7 text-primary hover:text-primary/80 flex gap-1 rounded-full glass text-[11px] px-3" onClick={restoreAll}><RotateCcw size={12} /> Restore</Button></div>
            </div>
            <div className="w-full flex flex-col items-center space-y-[24px] pb-20">
              {ingredients.map((item, i) => (
                <div key={i} className={cn("transition-all duration-300 w-[80%] min-h-[100px]", uncheckedItems.includes(i) ? 'opacity-40 scale-[0.98]' : 'hover:scale-[1.01] hover:-translate-y-[2px]')} style={{ padding: '16px 20px', borderRadius: '20px', display: 'flex', alignItems: 'flex-start', gap: '20px', background: uncheckedItems.includes(i) ? 'rgba(255,255,255,0.05)' : `linear-gradient(135deg, rgba(${getGlowColor(item.name)}, 0.15) 0%, rgba(${getGlowColor(item.name)}, 0.05) 100%)`, border: uncheckedItems.includes(i) ? '1px solid transparent' : `1px solid rgba(${getGlowColor(item.name)}, 0.3)`, boxShadow: uncheckedItems.includes(i) ? 'none' : `0 4px 20px rgba(${getGlowColor(item.name)}, 0.2), inset 0 1px 0 rgba(255,255,255,0.1)`, backdropFilter: 'blur(10px)' }}>
                  <div className="w-[60%] flex items-start gap-4"><IngredientImage name={item.name} glowColor={getGlowColor(item.name)} /><div className="flex flex-col flex-1"><div className="flex items-center gap-2"><div className={cn("w-4 h-4 rounded-full flex items-center justify-center cursor-pointer shrink-0", uncheckedItems.includes(i) ? 'bg-white/10 text-white/20' : 'bg-primary text-white')} onClick={() => toggleItem(i)}><CheckCircle2 size={12} /></div><h3 className={cn("text-white text-[15px] font-semibold leading-tight break-words", uncheckedItems.includes(i) && "line-through text-[#A0ADB8]")}>{item.name}</h3></div><p className="text-[12px] text-[#A0ADB8] mt-1 font-medium">Recipe needs: {scaleQuantity(item.quantity, scalingFactor)} {item.unit}</p></div></div>
                  <div className="w-[40%] flex flex-col items-end gap-2 self-center"><div className="flex items-center gap-2"><Badge variant="outline" className="border-white/10 bg-white/5 text-white text-[11px] px-2 py-0 rounded-full">{item.packageSize}</Badge><p className="font-bold text-primary text-[15px]">₹{item.estimatedPriceINR * (orderQuantities[i] || 0)}</p></div><div className="flex items-center glass rounded-full px-1 py-0.5 border-white/10"><Button variant="ghost" size="icon" className="h-[28px] w-[28px] rounded-full" onClick={() => adjustQty(i, -1)}><Minus size={12} /></Button><span className="font-bold text-[14px] w-6 text-center text-white">{orderQuantities[i] || 0}</span><Button variant="ghost" size="icon" className="h-[28px] w-[28px] rounded-full" onClick={() => adjustQty(i, 1)}><Plus size={12} /></Button></div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 glass border-t border-primary/20 bg-[#0A1628]/95 px-8 h-[65px] flex items-center">
          <div className="max-w-4xl mx-auto w-full grid grid-cols-3 items-center">
            <div className="flex flex-col"><p className="text-[#A0ADB8] uppercase tracking-wider text-[11px] font-bold">Items Selected</p><p className="text-[18px] font-bold text-white">{totalItems}</p></div>
            <div className="flex flex-col items-center"><p className="text-[#A0ADB8] uppercase tracking-wider text-[11px] font-bold">Estimated Total</p><p className="font-bold text-primary text-[20px]">₹{totalCost}</p></div>
            <div className="flex justify-end"><Button className="h-[40px] px-[20px] rounded-full text-[13px] font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xl group" onClick={() => setStep(1.5)}>Order Now 🛒 <ChevronRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" /></Button></div>
          </div>
        </div>
      )}

      {step === 1.5 && (
        <div className="fixed top-[60px] bottom-0 left-0 right-0 overflow-y-auto px-6 py-10 z-40 bg-black/40 backdrop-blur-sm">
          <div className="max-w-4xl mx-auto animate-in slide-in-from-bottom-4 duration-500">
            <div className="mb-8"><Button variant="ghost" onClick={() => setStep(1)} className="h-8 rounded-full glass hover:bg-white/10 text-[#F0F4F8] text-[12px] px-4 mb-4"><ArrowLeft className="mr-2" size={12} /> Back to Groceries</Button><h2 className="text-[24px] font-bold font-headline text-white tracking-tight">Choose Where to Order</h2><p className="text-[12px] text-[#A0ADB8] mt-1">Compare prices and delivery time before you order</p></div>
            <div className="space-y-4">
              {platforms.map((p) => (
                <div key={p.id} className="w-full rounded-[20px] glass p-6 grid grid-cols-[60px_1fr_140px_140px_140px] items-center gap-5 border border-white/10 transition-all duration-300 hover:-translate-y-1 hover:border-white/20 relative group" style={{ background: p.glow }}>
                  <div className="w-[48px] h-[48px] rounded-xl overflow-hidden bg-white/10 border border-white/5"><img src={p.logo} alt={p.name} className="w-full h-full object-contain p-1" /></div>
                  <div className="flex flex-col"><p className="text-white font-bold text-[15px]">{p.name}</p><p className="text-[11px] font-medium" style={{ color: p.color }}>{p.subtitle}</p></div>
                  <div className="flex flex-col"><div className="flex items-center gap-1.5"><p className="text-primary font-bold text-[18px]">₹{p.price}</p>{p.isBestPrice && <Badge className="bg-primary/10 text-primary border-primary/20 text-[9px] px-1.5 py-0">Cheapest</Badge>}</div></div>
                  <div className="flex items-center gap-2 text-[#A0ADB8]"><Clock size={14} style={{ color: p.color }} /><span className="text-[13px] font-medium">{p.time}</span></div>
                  <div className="flex justify-end relative">
                    {p.isBestPrice && <div className="absolute -top-12 right-0 bg-secondary/20 text-secondary border border-secondary/30 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest shadow-xl">Best Price 🏆</div>}
                    {p.fastest && <div className="absolute -top-12 right-[80px] bg-primary/20 text-primary border border-primary/30 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest shadow-xl flex items-center gap-1">Fastest ⚡</div>}
                    <Button className="rounded-full h-9 px-6 text-[13px] font-bold transition-all active:scale-95 shadow-lg" style={{ backgroundColor: p.color, color: p.id === 'blinkit' ? '#000' : '#fff' }} onClick={() => handlePlatformOrder(p)}>Order Now</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="glass-card border-none rounded-[3rem] p-10 text-center max-w-sm mx-auto z-[100]">
          <div className="flex flex-col items-center gap-6">
            <DialogHeader><DialogTitle className="text-[18px] font-bold font-headline text-white mb-2">Scan to Pay</DialogTitle><DialogDescription className="text-[28px] font-black text-primary tracking-tighter">₹{selectedPlatformPrice}</DialogDescription></DialogHeader>
            <div className="p-4 bg-white rounded-3xl shadow-2xl"><img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`upi://pay?pa=nutricookai@upi&pn=NutriCook AI&am=${selectedPlatformPrice}&cu=INR`)}`} alt="Payment QR Code" className="w-[180px] h-[180px]" /></div>
            <div className="space-y-1"><p className="text-[13px] text-white font-medium">Scan with GPay, PhonePe or Paytm</p><p className="text-[11px] text-[#A0ADB8] italic">UPI ID: nutricookai@upi</p></div>
            <Button className="w-full rounded-full h-11 text-[13px] font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-xl" onClick={() => { setShowPaymentDialog(false); setStep(2); }}>I have paid - Open Kitchen</Button>
          </div>
        </DialogContent>
      </Dialog>

      {step === 2 && (
        <div className="animate-in fade-in slide-in-from-right-12 duration-700 space-y-6 px-6 pt-6 relative z-10 pb-[100px]">
          <div className="sticky top-0 z-50 pt-2 pb-4 space-y-4">
            <div className="flex justify-between items-end mb-2">
              <div className="space-y-1">
                <p className="text-[12px] font-bold text-primary uppercase tracking-widest">Kitchen Mode</p>
                <h2 className="text-[18px] font-bold font-headline text-white">Cooking Progress</h2>
              </div>
              <p className="text-[12px] font-bold text-white/60">Step {cookingStep + 1} of {instructions.length}</p>
            </div>
            <Progress value={((cookingStep + 1) / instructions.length) * 100} className="h-1.5 bg-white/10" />
            <div className="flex justify-center gap-2 overflow-x-auto py-2 no-scrollbar">
              {instructions.map((_, i) => (
                <button key={i} onClick={() => setCookingStep(i)} className={cn("w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold transition-all border shrink-0", i < cookingStep ? "bg-primary border-primary text-primary-foreground" : i === cookingStep ? "bg-primary/20 border-primary text-primary shadow-[0_0_10px_rgba(82,183,136,0.4)]" : "bg-white/5 border-white/10 text-white/40")}>{i + 1}</button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8 items-start">
            <div className="space-y-6">
              <div className="relative group overflow-hidden rounded-[2.5rem] glass border-white/10 p-10 min-h-[400px] flex flex-col justify-center shadow-3xl">
                <span className="absolute -top-6 -left-6 text-[120px] font-black text-white/5 pointer-events-none select-none">{(cookingStep + 1).toString().padStart(2, '0')}</span>
                <div className="relative z-10 space-y-4">
                  <p className="text-primary text-[11px] font-bold uppercase tracking-widest">Step {cookingStep + 1}</p>
                  <h3 className="text-[15px] font-bold text-white font-headline leading-tight">{instructions[cookingStep].title}</h3>
                  <p className="text-[13px] leading-relaxed text-[#F0F4F8] font-light">{instructions[cookingStep].instruction}</p>
                  {detectedTimerValue && (
                    <div className="pt-6">
                      {!isTimerRunning && !timeLeft ? (
                        <Button onClick={() => handleStartTimer(detectedTimerValue)} className="rounded-full bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold px-6 flex gap-2 animate-bounce">
                          <Timer size={18} /> Start Timer - {detectedTimerValue} mins
                        </Button>
                      ) : (
                        <div className="p-6 rounded-2xl glass border-secondary/30 bg-secondary/5 flex flex-col items-center gap-2 animate-in zoom-in-95">
                          <div className="flex items-center gap-3">
                            <Timer className={cn("text-secondary", isTimerRunning && "animate-spin")} size={24} />
                            <span className="text-[32px] font-black text-white font-mono tabular-nums">
                              {Math.floor(timeLeft! / 60)}:{(timeLeft! % 60).toString().padStart(2, '0')}
                            </span>
                          </div>
                          <Button variant="ghost" className="text-secondary hover:text-secondary hover:bg-secondary/10 h-8 text-[11px]" onClick={() => { setIsTimerRunning(false); setTimeLeft(null); }}>Cancel Timer</Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-primary text-[11px] font-bold uppercase tracking-widest ml-1">Watch How To Cook</p>
                <div className="aspect-video glass rounded-[2rem] overflow-hidden shadow-2xl border-4 border-white/5 relative group bg-black/40">
                  {isLoadingVideo ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center animate-pulse">
                        <Play size={32} className="text-primary fill-primary ml-1" />
                      </div>
                    </div>
                  ) : videoId ? (
                    <iframe 
                      className="w-full h-full" 
                      src={`https://www.youtube.com/embed/${videoId}?autoplay=0&rel=0&modestbranding=1`} 
                      title="Cooking Video" 
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      style={{ border: 'none' }}
                    ></iframe>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                      <Youtube size={48} className="text-white/20" />
                      <p className="text-[13px] text-white/60">Video tutorial not found</p>
                      <Button 
                        variant="outline" 
                        className="rounded-full h-9 text-[12px] glass border-white/10"
                        onClick={() => window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(recipeData.dishName + ' recipe')}`, '_blank')}
                      >
                        Search on YouTube <ExternalLink size={12} className="ml-2" />
                      </Button>
                    </div>
                  )}
                </div>
                <div className="flex justify-end mt-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-primary hover:text-primary/80 text-[12px] h-8 rounded-full glass border-primary/20"
                    onClick={() => setVideoLanguage(prev => prev === 'en' ? 'hi' : 'en')}
                  >
                    {videoLanguage === 'en' ? 'हिंदी में देखें 🇮🇳' : 'Watch in English 🇬🇧'}
                  </Button>
                </div>
              </div>
              <Card className="glass p-6 rounded-[2rem] border-white/10">
                <div className="flex items-center gap-4 mb-4">
                  {dishImage && <img src={dishImage} alt={recipeData.dishName} className="w-16 h-16 rounded-2xl object-cover border-2 border-white/10" />}
                  <div>
                    <h4 className="text-white font-bold font-headline text-[15px]">{recipeData.dishName}</h4>
                    <div className="flex gap-2 mt-1">
                      {userData?.healthConditions?.slice(0, 2).map((c: string) => (<Badge key={c} variant="outline" className="text-[9px] border-primary/20 text-primary capitalize rounded-full px-2">{c}</Badge>))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl bg-white/5 text-center"><p className="text-[10px] text-white/40 uppercase font-bold">Total Time</p><p className="text-white font-bold text-[13px]">{recipeData.cookingTime}</p></div>
                  <div className="p-3 rounded-xl bg-white/5 text-center"><p className="text-[10px] text-white/40 uppercase font-bold">Servings</p><p className="text-white font-bold text-[13px]">{servings}</p></div>
                </div>
              </Card>
            </div>
          </div>
          <div className="fixed bottom-0 left-0 right-0 z-50 glass border-t border-white/10 bg-[#0A1628]/95 px-8 h-[75px] flex items-center">
            <div className="max-w-4xl mx-auto w-full flex justify-between items-center">
              <Button variant="ghost" className="rounded-full text-white/60 hover:text-white text-[13px]" disabled={cookingStep === 0} onClick={() => setCookingStep(s => s - 1)}><ArrowLeft className="mr-2" size={16} /> Previous Step</Button>
              {cookingStep < instructions.length - 1 ? (
                <Button className="rounded-full h-11 px-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-2xl font-bold text-[13px]" onClick={() => setCookingStep(s => s + 1)}>Next Step <ArrowRight className="ml-2" size={16} /></Button>
              ) : (
                <Button className="rounded-full h-11 px-8 bg-secondary hover:bg-secondary/90 text-white shadow-[0_0_20px_rgba(244,162,97,0.4)] font-bold animate-pulse text-[13px]" onClick={() => setStep(3)}>I'm Done Cooking 🍽️</Button>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-xl animate-in fade-in duration-500">
          <Card className="max-w-md w-full glass p-10 rounded-[3rem] border-white/10 shadow-[0_0_60px_rgba(82,183,136,0.2)] text-center relative overflow-hidden">
            <div className="absolute -top-20 -left-20 w-64 h-64 bg-primary/10 blur-[100px] rounded-full" />
            <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-secondary/10 blur-[100px] rounded-full" />
            <div className="relative z-10 space-y-6">
              <div className="relative inline-block group">
                <div className="absolute inset-0 bg-primary/20 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition duration-1000" />
                <Trophy size={80} className="text-secondary mx-auto drop-shadow-2xl animate-bounce" strokeWidth={1.5} />
              </div>
              <div className="space-y-2">
                <h2 className="text-[20px] font-bold font-headline text-white leading-tight">Amazing! Your {recipeData.dishName} is ready!</h2>
                <p className="text-[13px] text-white/60">How was your culinary experience with NutriCook AI?</p>
              </div>
              <div className="flex justify-center gap-3">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} onClick={() => setRating(s)} className="transition-all transform hover:scale-125 active:scale-90">
                    <Star size={36} strokeWidth={1} className={s <= rating ? "text-secondary fill-secondary drop-shadow-[0_0_10px_rgba(244,162,97,0.4)]" : "text-white/10"} />
                  </button>
                ))}
              </div>
              <div className="space-y-4">
                <textarea placeholder="Tell us how it went or any health notes..." className="w-full glass p-5 rounded-3xl border-white/10 focus:border-primary outline-none min-h-[100px] text-white placeholder:text-white/20 transition-all text-[13px]" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                <div className="flex flex-col gap-3">
                  <Button className="w-full h-12 rounded-full text-[14px] font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xl transition-all active:scale-95" disabled={rating === 0} onClick={handleFinishCooking}>Submit Feedback & Save History</Button>
                  <Button variant="ghost" className="text-white/40 hover:text-white h-10 text-[13px]" onClick={onBack}>Skip for now</Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
