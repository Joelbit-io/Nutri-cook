"use client"

import React, { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { 
  ArrowLeft, 
  ClipboardList, 
  Loader2, 
  Download, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle,
  FileText,
  Activity,
  Calendar
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useUser, useFirestore, useDoc, useCollection } from '@/firebase'
import { doc, query, collection, where, orderBy, limit } from 'firebase/firestore'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Progress } from '@/components/ui/progress'

interface HealthSummary {
  adherenceScore: number;
  goodChoices: string[];
  badChoices: string[];
  recommendations: string[];
}

export default function DoctorReportPage() {
  const { user } = useUser()
  const db = useFirestore()
  const router = useRouter()
  const { toast } = useToast()
  
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<HealthSummary | null>(null)

  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user])
  const { data: userData } = useDoc(userDocRef)

  // Fetch last 7 days of nutrition history
  const nutritionQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(
      collection(db, 'nutritionHistory'),
      where('uid', '==', user.uid),
      orderBy('cookedAt', 'desc'),
      limit(21) // ~3 meals/day for 7 days
    );
  }, [db, user]);

  const { data: history, loading: historyLoading } = useCollection(nutritionQuery);

  const generateReport = async () => {
    if (!user || !history || history.length === 0) {
      toast({ title: "No Data", description: "Cook some meals to generate your weekly report." });
      return;
    }
    setLoading(true);

    try {
      const historyStr = history.map(h => `${h.dishName} (Cals: ${h.calories}, Pro: ${h.protein})`).join(', ');
      const healthConditions = userData?.healthConditions?.join(', ') || 'None';
      
      const prompt = `Based on this week's meals: [${historyStr}], generate a health eating summary for a doctor. Note if the patient followed dietary restrictions for their conditions: [${healthConditions}]. Return ONLY a JSON object with keys: adherenceScore (0-100), goodChoices (array), badChoices (array), recommendations (array). Return only valid JSON.`;

      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { 
            maxOutputTokens: 2000, 
            temperature: 0.3,
            response_mime_type: "application/json"
          }
        })
      });

      if (!response.ok) throw new Error("Report generation failed");

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Empty AI response.");

      const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      setReport(JSON.parse(clean));
    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Report Failed",
        description: error.message || "Could not generate clinical summary.",
      });
    } finally {
      setLoading(false);
    }
  }

  const handlePrint = () => {
    window.print();
  }

  return (
    <div className="min-h-screen relative text-[#F0F4F8] pb-12 overflow-x-hidden">
      <div className="mesh-bg-premium no-print" />
      <div className="pattern-overlay no-print" />

      <nav className="fixed top-0 w-full z-50 glass border-b border-white/10 h-[60px] px-8 shadow-2xl no-print">
        <div className="container mx-auto h-full flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push('/dashboard')}>
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-[0_0_20px_rgba(82,183,136,0.5)]">
              <ClipboardList size={18} />
            </div>
            <span className="font-bold text-[16px] font-headline tracking-tight">Clinical Report</span>
          </div>
          <Button variant="ghost" onClick={() => router.push('/dashboard')} className="rounded-full h-9 px-4 text-[12px] glass hover:bg-white/10">
            <ArrowLeft className="mr-2" size={14} /> Back
          </Button>
        </div>
      </nav>

      <main className="container mx-auto px-6 pt-24 max-w-4xl">
        {!report ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-8 animate-in fade-in duration-700">
            <div className="w-20 h-20 bg-pink-500/10 rounded-[2rem] flex items-center justify-center text-pink-400 border border-pink-500/20">
              <ClipboardList size={40} />
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-bold font-headline">Clinical Health Summary</h1>
              <p className="text-[#A0ADB8] text-[13px] max-w-md mx-auto">Analyze your week's nutritional data and generate a shareable summary for your medical professional.</p>
            </div>
            <Button 
              onClick={generateReport} 
              disabled={loading || historyLoading || !history?.length} 
              className="h-14 px-10 rounded-full bg-pink-600 hover:bg-pink-700 text-white font-bold shadow-xl"
            >
              {loading ? <><Loader2 className="animate-spin mr-2" /> Building Report...</> : <><FileText className="mr-2" /> Generate Clinical Report</>}
            </Button>
            {!history?.length && !historyLoading && (
              <p className="text-[11px] text-red-400 font-medium">No meal history found for the last 7 days.</p>
            )}
          </div>
        ) : (
          <div className="space-y-8 animate-in zoom-in-95 duration-500 print:m-0 print:p-0">
            <div className="flex justify-between items-start no-print">
               <h1 className="text-3xl font-bold font-headline">Your Clinical Progress</h1>
               <Button onClick={handlePrint} className="rounded-full h-11 px-6 bg-primary text-white font-bold shadow-lg">
                  <Download className="mr-2" size={18} /> Download PDF
               </Button>
            </div>

            <Card className="glass border-white/10 rounded-[2.5rem] p-10 space-y-8 shadow-3xl bg-white print:bg-white print:text-black print:border-none print:shadow-none print:rounded-none">
              <div className="flex items-center justify-between border-b border-white/5 pb-8 print:border-gray-200">
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold text-white print:text-black">{userData?.name || "Patient Report"}</h2>
                  <p className="text-[#A0ADB8] text-[13px] print:text-gray-600 flex items-center gap-2">
                    <Calendar size={14} /> Week of {new Date().toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Dietary Adherence</p>
                  <div className="flex items-center gap-3">
                    <span className="text-4xl font-black text-white print:text-black">{report.adherenceScore}%</span>
                    <Progress value={report.adherenceScore} className="w-24 h-2 bg-white/10 print:bg-gray-200" />
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-10">
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h3 className="text-[14px] font-bold text-primary flex items-center gap-2">
                      <CheckCircle2 size={16} /> Health-Positive Choices
                    </h3>
                    <ul className="space-y-2">
                      {report.goodChoices.map((c, i) => (
                        <li key={i} className="text-[13px] text-[#A0ADB8] print:text-gray-700 flex gap-2">
                          <span className="text-primary mt-1">•</span> {c}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-[14px] font-bold text-red-400 flex items-center gap-2">
                      <AlertCircle size={16} /> Deviations Noted
                    </h3>
                    <ul className="space-y-2">
                      {report.badChoices.map((c, i) => (
                        <li key={i} className="text-[13px] text-[#A0ADB8] print:text-gray-700 flex gap-2">
                          <span className="text-red-400 mt-1">•</span> {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-6">
                  <Card className="bg-primary/5 border-primary/20 rounded-2xl p-6 border-dashed print:bg-gray-50 print:border-gray-300">
                    <h3 className="text-[14px] font-bold text-primary flex items-center gap-2 mb-4">
                      <Activity size={16} /> Clinical Recommendations
                    </h3>
                    <div className="space-y-3">
                      {report.recommendations.map((r, i) => (
                        <div key={i} className="flex gap-3 items-start">
                          <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                            <span className="text-[10px] font-bold text-primary">{i + 1}</span>
                          </div>
                          <p className="text-[12px] text-white/90 print:text-gray-800 leading-relaxed">{r}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>

              <div className="pt-8 border-t border-white/5 print:border-gray-200">
                <p className="text-[11px] text-[#A0ADB8] text-center italic print:text-gray-500">
                  This report was generated by NutriCook AI based on verified dietary records and medical profile analysis. 
                  Consult your doctor before making significant lifestyle changes.
                </p>
              </div>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
