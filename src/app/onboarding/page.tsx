"use client"

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileText, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { useUser, useFirestore } from '@/firebase'
import { doc, updateDoc } from 'firebase/firestore'
import { analyzeMedicalReport } from '@/ai/flows/analyze-medical-report-flow'
import { useToast } from '@/hooks/use-toast'
import { errorEmitter } from '@/firebase/error-emitter'
import { FirestorePermissionError } from '@/firebase/errors'

export default function OnboardingPage() {
  const { user } = useUser()
  const db = useFirestore()
  const router = useRouter()
  const { toast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)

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

  const handleProcessReport = async () => {
    if (!file || !user || !db) return
    setLoading(true)

    const reader = new FileReader()
    reader.onloadend = async () => {
      const base64data = reader.result as string
      
      try {
        const analysis = await analyzeMedicalReport({ medicalReportDataUri: base64data })

        const userRef = doc(db, 'users', user.uid);
        const updateData = {
          healthConditions: analysis.healthConditions || [],
          dietaryRestrictions: analysis.dietaryRestrictions || [],
          reportUploaded: true
        }

        updateDoc(userRef, updateData)
          .then(() => {
            toast({
              title: "Health Profile Created",
              description: `Extracted: ${analysis.healthConditions.length > 0 ? analysis.healthConditions.join(', ') : 'No conditions found'}`,
            })
            window.location.replace('/dashboard');
          })
          .catch(async (error) => {
            const permissionError = new FirestorePermissionError({
              path: userRef.path,
              operation: 'update',
              requestResourceData: updateData
            })
            errorEmitter.emit('permission-error', permissionError)
            setLoading(false)
          })

      } catch (analysisError) {
        console.error("Gemini analysis failed:", analysisError)
        toast({
          variant: "destructive",
          title: "Analysis Failed",
          description: "Gemini couldn't process this file. Please try a clearer document or image.",
        })
        setLoading(false)
      }
    }

    reader.onerror = () => {
      toast({
        variant: "destructive",
        title: "Reader Error",
        description: "Failed to read the local file.",
      })
      setLoading(false)
    }

    reader.readAsDataURL(file)
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex items-center justify-center p-6 text-[14px]">
      <Card className="max-w-md w-full shadow-2xl rounded-[2rem] overflow-hidden border-none bg-white">
        <CardHeader className="bg-primary text-white p-8 text-center">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
            <FileText size={24} />
          </div>
          <CardTitle className="text-[20px] font-headline">Setup Your Profile</CardTitle>
          <CardDescription className="text-white/80 mt-1 text-[13px]">
            Upload your report. NutriCook AI will analyze it locally and extract your health needs.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-8">
          <div className="space-y-6">
            <div 
              className={`border-3 border-dashed rounded-2xl p-8 text-center transition-all duration-300 ${
                file ? 'border-primary bg-primary/5 shadow-inner' : 'border-muted-foreground/20 hover:border-primary/50 bg-[#F9F9FB]'
              }`}
            >
              <input 
                type="file" 
                id="report-upload" 
                className="hidden" 
                onChange={handleFileChange}
                accept=".pdf,image/*"
              />
              <label htmlFor="report-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${file ? 'bg-primary text-white' : 'bg-white shadow-sm text-primary'}`}>
                  {file ? <CheckCircle2 size={28} /> : <Upload size={28} />}
                </div>
                <div>
                  <p className="font-bold text-[14px]">{file ? file.name : "Select medical report"}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">PDF or Image (Max 5MB)</p>
                </div>
              </label>
            </div>

            <div className="flex gap-3 items-start bg-accent/10 p-4 rounded-xl border border-accent/20">
              <AlertCircle className="text-accent shrink-0 mt-0.5" size={16} />
              <p className="text-[12px] leading-relaxed text-foreground/80">
                <strong>Privacy Note:</strong> Your file is processed directly by the AI. We do not store your documents in our database.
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
                  Analyzing conditions...
                </>
              ) : (
                "Extract Health Profile"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
