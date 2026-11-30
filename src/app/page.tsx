"use client"

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import { 
  Leaf, 
  Sparkles, 
  ArrowRight, 
  Menu,
  X,
  LogIn
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { Badge } from '@/components/ui/badge'
import { useAuth, useFirestore } from '@/firebase'
import { 
  GoogleAuthProvider, 
  signInWithPopup
} from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { useToast } from '@/hooks/use-toast'

export default function LandingPage() {
  const auth = useAuth()
  const db = useFirestore()
  const { toast } = useToast()
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLogin = () => {
    const provider = new GoogleAuthProvider();
    signInWithPopup(auth, provider)
      .then(async (result) => {
        const user = result.user;
        const userRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userRef);
        
        if (!userDoc.exists()) {
          // Brand new user - create profile and send to upload
          await setDoc(userRef, {
            name: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
            reportUploaded: false,
            healthConditions: [],
            createdAt: new Date()
          });
          window.location.replace('/upload');
        } else if (userDoc.data()?.reportUploaded === true) {
          // Returning user who already uploaded - go to dashboard
          window.location.replace('/dashboard');
        } else {
          // User exists but never uploaded report - send to upload
          window.location.replace('/upload');
        }
      })
      .catch((error) => {
        console.error('Login error:', error.code);
      });
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[14px]">
      <nav className={`fixed top-0 w-full z-50 transition-all duration-300 h-[60px] flex items-center ${isScrolled ? 'glass' : 'bg-transparent'}`}>
        <div className="container mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white">
              <Leaf size={18} />
            </div>
            <span className="text-[16px] font-bold text-primary font-headline tracking-tight">NutriCook AI</span>
          </div>

          <div className="hidden md:flex items-center gap-6">
            <Button onClick={handleLogin} className="rounded-full h-9 px-5 text-[13px] font-semibold">
              <LogIn className="mr-2 h-4 w-4" />
              Get Started
            </Button>
          </div>

          <button className="md:hidden text-primary" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      <section className="relative min-h-screen flex items-center pt-16 overflow-hidden bg-gradient-to-br from-[#FAFAF7] to-[#F0F7F4]">
        <div className="container mx-auto px-6 grid md:grid-cols-2 gap-10 items-center">
          <Reveal className="flex flex-col gap-4">
            <Badge variant="outline" className="w-fit border-primary/20 bg-primary/5 text-primary py-0.5 px-3 rounded-full flex gap-1.5 items-center text-[11px]">
              <Sparkles size={12} />
              AI Powered Health Cooking
            </Badge>
            <h1 className="text-5xl md:text-7xl font-bold leading-[1.1] text-foreground font-headline">
              Cook Smarter,<br />
              <span className="text-secondary">Eat Safer.</span>
            </h1>
            <p className="text-[14px] text-muted-foreground leading-relaxed max-w-xl">
              NutriCook AI analyzes your medical profile and automatically adjusts recipes to keep your meals safe and healthy.
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <Button onClick={handleLogin} className="rounded-full px-6 h-12 text-[15px] font-bold bg-primary hover:bg-primary/90">
                Get Started with Google
                <ArrowRight className="ml-2" size={18} />
              </Button>
            </div>
          </Reveal>

          <Reveal delay={200} className="relative">
            <div className="relative w-full aspect-square max-w-sm mx-auto">
              <Image 
                src="https://picsum.photos/seed/food123/800/800" 
                alt="Healthy Meal" 
                fill
                className="rounded-full border-8 border-white shadow-2xl object-cover"
                data-ai-hint="healthy salad"
              />
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
