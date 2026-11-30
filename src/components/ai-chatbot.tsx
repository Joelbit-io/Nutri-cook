"use client"

import React, { useState, useMemo, useEffect } from 'react';
import { MessageCircle, X, Send, Loader2, Sparkles, ChefHat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useUser, useFirestore, useCollection, useDoc } from '@/firebase';
import { collection, query, where, limit, orderBy, doc } from 'firebase/firestore';

interface AIChatbotProps {
  onSearch?: (term: string) => void;
}

export const AIChatbot = ({ onSearch }: AIChatbotProps) => {
  const { user } = useUser();
  const db = useFirestore();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [recLoading, setRecLoading] = useState(false);

  // Fetch user profile for health conditions
  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData } = useDoc(userDocRef);

  // Fetch cooking history for personalized suggestions
  const historyQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(
      collection(db, 'cookingHistory'),
      where('userId', '==', user.uid),
      orderBy('cookedAt', 'desc'),
      limit(10)
    );
  }, [db, user]);

  const { data: cookingHistory } = useCollection(historyQuery);

  // Listen for open event from feature cards
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-chatbot', handleOpen);
    return () => window.removeEventListener('open-chatbot', handleOpen);
  }, []);

  // Generate suggestions when chatbot opens
  useEffect(() => {
    if (isOpen && recommendations.length === 0 && !recLoading) {
      getSuggestions();
    }
  }, [isOpen]);

  const getSuggestions = async () => {
    if (!user) return;
    setRecLoading(true);

    try {
      const historyStr = cookingHistory?.map(h => `${h.dishName} (${h.rating} stars)`).join(', ') || 'No history yet';
      const healthStr = userData?.healthConditions?.join(', ') || 'None';

      const prompt = `Return ONLY a valid JSON array of 3 healthy Indian dish names. 
      Context: User cooked [${historyStr}]. Health conditions: [${healthStr}]. 
      Suggest 3 new healthy dishes they would enjoy today based on ratings and health needs. 
      Format: ["Dish 1", "Dish 2", "Dish 3"]`;

      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { 
            response_mime_type: "application/json",
            temperature: 0.7 
          }
        })
      });

      if (!response.ok) throw new Error("Rec failed");

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        setRecommendations(JSON.parse(text));
      }
    } catch (e) {
      console.error("Failed to get suggestions:", e);
      setRecommendations(["Healthy Biryani", "Palak Paneer", "Dal Tadka"]); // Fallbacks
    } finally {
      setRecLoading(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setMessages((prev) => [...prev, { role: 'user', text: userMessage }]);
    setInput('');
    setLoading(true);

    try {
      // Build context for AI
      const healthContext = userData?.healthConditions?.length 
        ? `User's health conditions: ${userData.healthConditions.join(', ')}` 
        : "User has no specified health conditions.";
      
      const historyContext = cookingHistory?.length
        ? `User's recent cooking history (dish - rating): ${cookingHistory.map(h => `${h.dishName} - ${h.rating} stars`).join(', ')}`
        : "User has no cooking history yet.";

      const systemPrompt = `You are NutriCook AI, a health-aware Indian culinary assistant. 
      ${healthContext}
      ${historyContext}
      
      Instructions:
      1. Always suggest healthy variations of Indian dishes.
      2. If the user asks for suggestions, look at their high-rated dishes (4-5 stars) and suggest similar flavor profiles or complementary dishes.
      3. Use phrases like "Based on your 5-star rating of [Dish], you might enjoy [Suggestion] today!" when relevant.
      4. Keep health conditions top-of-mind.
      5. Be encouraging and concise.`;

      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [{ text: systemPrompt }] },
            ...messages.map(m => ({
              role: m.role === 'user' ? "user" : "model",
              parts: [{ text: m.text }]
            })),
            { role: "user", parts: [{ text: userMessage }] }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1000,
          }
        })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || "AI request failed");
      }

      const data = await response.json();
      const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text || "I'm sorry, I couldn't process that.";
      setMessages((prev) => [...prev, { role: 'ai', text: aiText }]);
    } catch (error: any) {
      console.error("Chat Error:", error);
      setMessages((prev) => [...prev, { role: 'ai', text: `Error: ${error.message || "Failed to connect to AI."}` }]);
    } finally {
      setLoading(false);
    }
  };

  const handleRecClick = (term: string) => {
    if (onSearch) {
      onSearch(term);
      setIsOpen(false);
    }
  };

  if (!isOpen) {
    return (
      <Button
        className="fixed bottom-8 left-8 w-14 h-14 rounded-full shadow-2xl bg-primary text-primary-foreground hover:bg-primary/90 z-[70] transition-transform hover:scale-110 active:scale-95"
        onClick={() => setIsOpen(true)}
      >
        <MessageCircle size={24} />
      </Button>
    );
  }

  return (
    <Card className="fixed bottom-8 left-8 w-80 h-[500px] flex flex-col glass border-white/10 z-[70] shadow-3xl animate-in slide-in-from-bottom-4 duration-300">
      <div className="p-4 border-b border-white/5 flex justify-between items-center bg-primary/10 rounded-t-lg">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-primary" />
          <span className="font-bold text-[13px] tracking-tight">NutriCook Assistant</span>
        </div>
        <button onClick={() => setIsOpen(false)} className="text-white/40 hover:text-white transition-colors">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
        {/* Personalized Suggestions Area */}
        <div className="space-y-2 mb-2">
          <div className="flex items-center gap-2 mb-1">
            <ChefHat size={14} className="text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#A0ADB8]">Suggested for you</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recLoading ? (
              <div className="flex items-center gap-2 py-1 px-3 glass rounded-full opacity-50">
                <Loader2 className="animate-spin text-primary" size={10} />
                <span className="text-[10px]">Analyzing tastes...</span>
              </div>
            ) : (
              recommendations.map((rec) => (
                <button
                  key={rec}
                  onClick={() => handleRecClick(rec)}
                  className="px-3 py-1.5 rounded-full glass border-white/10 text-[11px] font-bold text-white hover:bg-primary/20 hover:border-primary/30 transition-all active:scale-95"
                >
                  {rec}
                </button>
              ))
            )}
          </div>
        </div>

        {messages.length === 0 && (
          <div className="text-center py-4 space-y-2">
            <p className="text-[12px] text-[#A0ADB8]">Based on your previous 5-star dishes, I've got some fresh ideas above!</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={cn("max-w-[85%] rounded-2xl p-3 text-[12px] leading-relaxed shadow-sm", 
            msg.role === 'user' 
              ? "ml-auto bg-primary text-primary-foreground font-medium" 
              : "mr-auto glass border-white/10 text-white"
          )}>
            {msg.text}
          </div>
        ))}
        {loading && (
          <div className="mr-auto glass border-white/10 p-3 rounded-2xl flex items-center gap-2">
            <Loader2 className="animate-spin text-primary" size={14} />
            <span className="text-[11px] text-[#A0ADB8]">Thinking...</span>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/5 flex gap-2">
        <Input
          placeholder="Ask a question..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          className="h-10 text-[12px] bg-white/5 border-none focus-visible:ring-1 focus-visible:ring-primary/50"
        />
        <Button size="icon" className="h-10 w-10 shrink-0 rounded-xl bg-primary hover:bg-primary/90" onClick={handleSend} disabled={loading}>
          <Send size={16} />
        </Button>
      </div>
    </Card>
  );
};
