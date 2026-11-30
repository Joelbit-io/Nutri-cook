"use client"

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileText, AlertCircle, Loader2, CheckCircle2, X, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useUser, useFirestore } from '@/firebase'
import { doc, updateDoc, getDoc } from 'firebase/firestore'
import { useToast } from '@/hooks/use-toast'
import { errorEmitter } from '@/firebase/error-emitter'
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors'

export default function UploadPage() {
  const { user } = useUser()
  const db = useFirestore()
  const router = useRouter()
  const { toast } = useToast()
  
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [analysisResults, setAnalysisResults] = useState<{
    healthConditions: string[],
    dietaryRestrictions: string[],
    summary: string
  } | null>(null)
  const [newCondition, setNewCondition] = useState('')

  const analyzeMedicalReport = async (base64Image: string, mimeType: string) => {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Image
                }
              },
              {
                text: `Analyze this medical report and extract all health conditions, diseases, and medical issues. 
                Return ONLY a JSON object like this:
                {
                  "healthConditions": ["Type 2 Diabetes", "Hypertension", "High Cholesterol"],
                  "dietaryRestrictions": ["avoid sugar", "low sodium", "low fat"],
                  "summary": "Brief summary of health status"
                }
                Only return JSON, nothing else.`
              }
            ]
          }],
          generationConfig: { 
            max_output_tokens: 1000, 
            temperature: 0.1,
            response_mime_type: "application/json" 
          }
        })
      }
    );
    
    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    
    const text = data.candidates[0].content.parts[0].text;
    
    let clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const jsonStart = clean.indexOf('{');
    const jsonEnd = clean.lastIndexOf('}');

    if (jsonStart !== -1 && jsonEnd !== -1) {
      try {
        return JSON.parse(clean.substring(jsonStart, jsonEnd + 1));
      } catch (e) {
        console.error('Failed to parse JSON segment:', e);
      }
    }

    return {
      healthConditions: ["The automatic extraction was not able to identify your conditions. Please add them manually if needed."],
      dietaryRestrictions: [],
      summary: text.substring(0, 200)
    };
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      if (selectedFile.size > 5 * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: "File too large",
          description: "Please upload a file smaller than 5MB.",
        })
        return
      }
      setFile(selectedFile)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
  }

  const handleProcessReport = async () => {
    if (!file || !user || !db) return
    setLoading(true)

    const reader = new FileReader()
    reader.onloadend = async () => {
      const result = reader.result as string
      const commaIndex = result.indexOf(',')
      const base64data = result.substring(commaIndex + 1)
      const mimeType = result.substring(result.indexOf(':') + 1, result.indexOf(';')) || file.type || 'application/pdf'
      
      try {
        const analysis = await analyzeMedicalReport(base64data, mimeType)
        setAnalysisResults(analysis)
      } catch (analysisError: any) {
        console.error("Gemini analysis failed:", analysisError)
        toast({
          variant: "destructive",
          title: "Analysis Failed",
          description: analysisError.message || "Gemini couldn't process this file.",
        })
      } finally {
        setLoading(false)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleAddCondition = () => {
    if (!newCondition.trim() || !analysisResults) return
    setAnalysisResults({
      ...analysisResults,
      healthConditions: [...analysisResults.healthConditions, newCondition.trim()]
    })
    setNewCondition('')
  }

  const handleRemoveCondition = (index: number) => {
    if (!analysisResults) return
    const updated = [...analysisResults.healthConditions]
    updated.splice(index, 1)
    setAnalysisResults({
      ...analysisResults,
      healthConditions: updated
    })
  }

  const handleFinalConfirm = async () => {
    if (!user || !db || !analysisResults || !file) return
    setLoading(true)

    const userRef = doc(db, 'users', user.uid);
    try {
      const userSnap = await getDoc(userRef);
      const userData = userSnap.data();

      const existingReports = userData?.reports || [];
      const existingConditions = userData?.healthConditions || [];
      const existingRestrictions = userData?.dietaryRestrictions || [];

      const newReport = {
        id: Math.random().toString(36).substring(2, 15),
        name: file.name,
        uploadedAt: new Date().toISOString(),
        healthConditions: analysisResults.healthConditions,
        dietaryRestrictions: analysisResults.dietaryRestrictions,
        summary: analysisResults.summary
      };

      const mergedConditions = Array.from(new Set([...existingConditions, ...analysisResults.healthConditions]));
      const mergedRestrictions = Array.from(new Set([...existingRestrictions, ...analysisResults.dietaryRestrictions]));

      const updateData = {
        reports: [...existingReports, newReport],
        healthConditions: mergedConditions,
        dietaryRestrictions: mergedRestrictions,
        reportUploaded: true
      }

      updateDoc(userRef, updateData)
        .then(() => {
          toast({
            title: "Health Profile Updated",
            description: "Your safe cooking profile has been updated with the new report.",
          })
          router.replace('/dashboard');
        })
        .catch(async (serverError) => {
          const permissionError = new FirestorePermissionError({
            path: userRef.path,
            operation: 'update',
            requestResourceData: updateData,
          } satisfies SecurityRuleContext);

          errorEmitter.emit('permission-error', permissionError);
          setLoading(false);
        });

    } catch (error: any) {
      console.error("Confirmation failed:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save your health data.",
      });
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex items-center justify-center p-6 text-[14px]">
      <Card className="max-w-md w-full shadow-2xl rounded-[2rem] overflow-hidden border-none bg-white">
        <CardHeader className="bg-primary text-white p-8 text-center relative">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
            <FileText size={24} />
          </div>
          <CardTitle className="text-[20px] font-headline">Update Health Profile</CardTitle>
          <CardDescription className="text-white/80 mt-1 text-[13px]">
            {analysisResults ? "Review and confirm your health conditions" : "Upload your medical report. NutriCook AI will merge it with your profile."}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-8">
          {!analysisResults ? (
            <div className="space-y-6">
              {!file ? (
                <div className="border-3 border-dashed rounded-2xl p-8 text-center border-muted-foreground/20 hover:border-primary/50 bg-[#F9F9FB] transition-all">
                  <input 
                    type="file" 
                    id="report-upload" 
                    className="hidden" 
                    onChange={handleFileChange}
                    accept=".pdf,image/*"
                  />
                  <label htmlFor="report-upload" className="cursor-pointer flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-full flex items-center justify-center bg-white shadow-sm text-primary">
                      <Upload size={28} />
                    </div>
                    <div>
                      <p className="font-bold text-[14px]">Select medical report</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">PDF or Image (Max 5MB)</p>
                    </div>
                  </label>
                </div>
              ) : (
                <div className="border-2 border-primary bg-primary/5 rounded-2xl p-6 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center">
                      <CheckCircle2 size={20} />
                    </div>
                    <div className="overflow-hidden">
                      <p className="font-bold text-[13px] truncate max-w-[180px]">{file.name}</p>
                      <p className="text-[11px] text-muted-foreground">Ready to analyze</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50 rounded-full" onClick={handleRemoveFile}>
                    <Trash2 size={18} />
                  </Button>
                </div>
              )}

              <div className="flex gap-3 items-start bg-accent/10 p-4 rounded-xl border border-accent/20">
                <AlertCircle className="text-accent shrink-0 mt-0.5" size={16} />
                <p className="text-[12px] leading-relaxed text-foreground/80">
                  Adding a new report will merge its findings with your existing health conditions.
                </p>
              </div>

              <Button 
                className="w-full h-12 rounded-full text-[15px] font-bold shadow-xl transition-transform active:scale-95" 
                disabled={!file || loading}
                onClick={handleProcessReport}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 animate-spin" size={18} />
                    Analyzing report...
                  </>
                ) : (
                  "Extract & Merge Conditions"
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="space-y-4">
                <label className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">Extracted from this report</label>
                <div className="flex flex-wrap gap-2">
                  {analysisResults.healthConditions.map((condition, idx) => (
                    <Badge key={idx} variant="secondary" className="px-3 py-1.5 flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 text-primary text-[12px]">
                      {condition}
                      <button onClick={() => handleRemoveCondition(idx)} className="hover:text-red-500 transition-colors">
                        <X size={14} />
                      </button>
                    </Badge>
                  ))}
                  {analysisResults.healthConditions.length === 0 && (
                    <p className="text-[13px] text-muted-foreground italic">No conditions detected. Add them manually below.</p>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <Input 
                    placeholder="Add condition (e.g. Hypertension)" 
                    value={newCondition}
                    onChange={(e) => setNewCondition(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCondition()}
                    className="h-10 text-[13px] rounded-full"
                  />
                  <Button size="icon" className="h-10 w-10 shrink-0 rounded-full" onClick={handleAddCondition}>
                    <Plus size={18} />
                  </Button>
                </div>
              </div>

              <div className="pt-4 space-y-3">
                <Button 
                  className="w-full h-12 rounded-full text-[15px] font-bold shadow-xl bg-primary text-white" 
                  onClick={handleFinalConfirm}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="animate-spin" size={20} /> : "Merge and Continue"}
                </Button>
                <Button 
                  variant="ghost" 
                  className="w-full h-10 rounded-full text-[13px] text-muted-foreground flex items-center justify-center gap-2"
                  onClick={() => { setAnalysisResults(null); setFile(null); }}
                >
                  <RotateCcw size={14} />
                  Re-upload Different Report
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
