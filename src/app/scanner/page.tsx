"use client"

import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { 
  ArrowLeft, 
  Camera, 
  Upload, 
  Loader2, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  XCircle,
  Sparkles,
  ChefHat,
  ChevronRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useUser, useFirestore, useDoc } from '@/firebase'
import { doc } from 'firebase/firestore'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'

interface ScanResult {
  foodName: string;
  ingredients: string[];
  isHealthySafe: boolean;
  warnings: string;
  healthierAlternative: string;
}

export default function FoodScannerPage() {
  const { user } = useUser()
  const db = useFirestore()
  const router = useRouter()
  const { toast } = useToast()
  
  const [loading, setLoading] = useState(false)
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null)
  const [scanResult, setScanResult] = useState<ScanResult | null>(null)
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user])
  const { data: userData } = useDoc(userDocRef)

  useEffect(() => {
    const getCameraPermission = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        setHasCameraPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Error accessing camera:', error);
        setHasCameraPermission(false);
      }
    };
    getCameraPermission();

    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const handleCapture = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const context = canvasRef.current.getContext('2d');
    if (!context) return;
    
    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    context.drawImage(videoRef.current, 0, 0);
    
    const base64Image = canvasRef.current.toDataURL('image/jpeg');
    setCapturedImage(base64Image);
    analyzeImage(base64Image.split(',')[1], 'image/jpeg');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      setCapturedImage(result);
      analyzeImage(result.split(',')[1], file.type);
    };
    reader.readAsDataURL(file);
  };

  const analyzeImage = async (base64: string, mime: string) => {
    setLoading(true);
    setScanResult(null);

    try {
      const healthConditions = userData?.healthConditions?.join(', ') || 'None';
      const prompt = `Analyze this food image. Identify what food this is. Check if it is safe for someone with these health conditions: ${healthConditions}. Return ONLY a JSON object with keys: foodName, ingredients (array of strings), isHealthySafe (boolean), warnings (string), healthierAlternative (string). Return only valid JSON.`;

      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyASmRu4C_xkN_ma9S_0S5OrKxAcUedmNUA", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inline_data: { mime_type: mime, data: base64 } },
              { text: prompt }
            ]
          }],
          generationConfig: { 
            maxOutputTokens: 2000, 
            temperature: 0.1,
            response_mime_type: "application/json"
          }
        })
      });

      if (!response.ok) throw new Error("AI Vision failed");

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("No data extracted.");

      const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      setScanResult(JSON.parse(clean));
    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Scan Analysis Failed",
        description: error.message || "Could not analyze the image.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative text-[#F0F4F8] pb-12 overflow-x-hidden">
      <div className="mesh-bg-premium" />
      <div className="pattern-overlay" />

      <nav className="fixed top-0 w-full z-50 glass border-b border-white/10 h-[60px] px-8 shadow-2xl">
        <div className="container mx-auto h-full flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push('/dashboard')}>
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-[0_0_20px_rgba(82,183,136,0.5)]">
              <Camera size={18} />
            </div>
            <span className="font-bold text-[16px] font-headline tracking-tight">Food Scanner</span>
          </div>
          <Button variant="ghost" onClick={() => router.push('/dashboard')} className="rounded-full h-9 px-4 text-[12px] glass hover:bg-white/10">
            <ArrowLeft className="mr-2" size={14} /> Back
          </Button>
        </div>
      </nav>

      <main className="container mx-auto px-6 pt-24 max-w-2xl">
        {!scanResult ? (
          <div className="space-y-8">
            <div className="text-center space-y-2">
              <h1 className="text-3xl font-bold font-headline">Smart Food Scanner</h1>
              <p className="text-[#A0ADB8] text-[13px]">Scan labels or dishes to check safety against your health profile.</p>
            </div>

            <Card className="glass border-white/10 rounded-[2.5rem] overflow-hidden shadow-3xl bg-black/20">
              <div className="relative aspect-square md:aspect-video w-full">
                <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
                
                {hasCameraPermission === false && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 p-8 text-center space-y-4">
                    <XCircle size={48} className="text-red-400" />
                    <Alert variant="destructive" className="max-w-xs">
                      <AlertTitle>Camera Access Required</AlertTitle>
                      <AlertDescription>Please enable camera permissions in your browser settings.</AlertDescription>
                    </Alert>
                    <div className="flex flex-col gap-2 w-full max-w-xs">
                      <Input type="file" accept="image/*" className="hidden" id="upload-food" onChange={handleFileUpload} />
                      <Button asChild variant="outline" className="w-full h-12 rounded-xl glass border-white/20">
                        <label htmlFor="upload-food" className="cursor-pointer flex items-center justify-center gap-2">
                          <Upload size={18} /> Upload Image Instead
                        </label>
                      </Button>
                    </div>
                  </div>
                )}

                {loading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm z-20">
                    <Loader2 className="animate-spin text-primary mb-4" size={48} />
                    <p className="text-primary font-bold animate-pulse">Analyzing with Gemini...</p>
                  </div>
                )}
              </div>
              <CardContent className="p-8 flex justify-center gap-4">
                <Button onClick={handleCapture} disabled={loading || !hasCameraPermission} className="h-14 px-8 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-2xl">
                  <Camera className="mr-2" size={20} /> Capture Food
                </Button>
                <div className="relative">
                  <Input type="file" accept="image/*" className="hidden" id="upload-food-2" onChange={handleFileUpload} />
                  <Button asChild variant="outline" className="h-14 w-14 rounded-full glass border-white/20 p-0 flex items-center justify-center">
                    <label htmlFor="upload-food-2" className="cursor-pointer">
                      <Upload size={20} />
                    </label>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="relative rounded-[2.5rem] overflow-hidden aspect-video border-4 border-white/5 shadow-3xl">
              <img src={capturedImage!} alt="Captured food" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex flex-col justify-end p-8">
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-bold font-headline">{scanResult.foodName}</h2>
                  {scanResult.isHealthySafe ? (
                    <Badge className="bg-green-500 text-white flex items-center gap-1.5 px-4 py-1.5 rounded-full">
                      <ShieldCheck size={16} /> Safe to Eat
                    </Badge>
                  ) : (
                    <Badge className="bg-red-500 text-white flex items-center gap-1.5 px-4 py-1.5 rounded-full">
                      <AlertCircle size={16} /> Health Risk
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-6">
              <Card className="glass border-white/10 rounded-[2rem] p-6 space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className={scanResult.isHealthySafe ? "text-primary" : "text-red-400"} size={20} />
                  <h3 className="font-bold text-[16px]">Safety Analysis</h3>
                </div>
                <p className="text-[14px] text-[#A0ADB8] leading-relaxed bg-white/5 p-4 rounded-xl border border-white/10">
                  {scanResult.warnings}
                </p>
              </Card>

              <div className="grid md:grid-cols-2 gap-6">
                <Card className="glass border-white/10 rounded-[2rem] p-6">
                  <h3 className="font-bold text-[14px] mb-4 text-primary/80 uppercase tracking-widest">Ingredients Detected</h3>
                  <div className="flex flex-wrap gap-2">
                    {scanResult.ingredients.map(ing => (
                      <Badge key={ing} variant="outline" className="bg-white/5 border-white/10 text-[#F0F4F8]">{ing}</Badge>
                    ))}
                  </div>
                </Card>

                <Card className="glass border-primary/20 bg-primary/5 rounded-[2rem] p-6 border-dashed">
                  <h3 className="font-bold text-[14px] mb-2 text-primary uppercase tracking-widest flex items-center gap-2">
                    <Sparkles size={16} /> Better Alternative
                  </h3>
                  <p className="text-[13px] text-primary/90 font-medium">{scanResult.healthierAlternative}</p>
                </Card>
              </div>

              <div className="flex flex-col gap-3">
                <Button onClick={() => setScanResult(null)} className="h-14 rounded-full glass border-white/10 font-bold hover:bg-white/10">
                  <Camera className="mr-2" size={18} /> Scan Another
                </Button>
                <Button onClick={() => router.push(`/dashboard?q=${encodeURIComponent(scanResult.foodName)}`)} className="h-14 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-xl">
                  Get Healthy Recipe for {scanResult.foodName} <ChevronRight className="ml-2" size={18} />
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
