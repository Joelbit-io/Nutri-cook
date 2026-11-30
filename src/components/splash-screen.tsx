"use client"

import React from 'react'
import { ChefHat } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SplashScreenProps {
  isExiting: boolean;
}

export function SplashScreen({ isExiting }: SplashScreenProps) {
  return (
    <div className={cn(
      "fixed inset-0 z-[100] bg-[#0A1628] flex items-center justify-center p-6 transition-all duration-300 ease-in-out",
      isExiting ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
    )}>
      <div className="max-w-2xl w-full glass border-white/5 rounded-[2.5rem] p-12 shadow-3xl relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-primary/5 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-12">
          {/* Logo Section */}
          <div className="relative">
            <div className="w-48 h-48 rounded-full bg-[#0D1B2D] border border-white/5 flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 opacity-20">
                <div className="absolute top-1/4 left-0 w-8 h-px bg-primary" />
                <div className="absolute top-1/4 left-8 w-px h-8 bg-primary" />
                <div className="absolute bottom-1/4 right-0 w-8 h-px bg-primary" />
                <div className="absolute bottom-1/4 right-8 w-px h-8 bg-primary -translate-y-full" />
              </div>
              
              <div className="bg-white rounded-3xl p-6 shadow-2xl animate-bounce duration-[2000ms]">
                <div className="relative">
                  <ChefHat size={60} className="text-[#0A1628]" strokeWidth={1.5} />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-8 bg-primary rounded-full blur-[2px] opacity-80" />
                  <div className="absolute top-2 right-0 w-2 h-2 bg-secondary rounded-full shadow-[0_0_8px_rgba(244,162,97,0.8)]" />
                </div>
              </div>
            </div>
          </div>

          {/* Text Section */}
          <div className="flex-1 space-y-6 text-center md:text-left">
            <div className="space-y-1">
              <h1 className="text-5xl md:text-6xl font-bold font-headline tracking-tight flex flex-wrap justify-center md:justify-start gap-x-4">
                <span className="text-white">Nutri</span>
                <span className="text-primary">Cook</span>
                <span className="text-secondary">AI</span>
              </h1>
              <div className="h-px w-full bg-gradient-to-r from-white/10 via-white/5 to-transparent mt-2" />
              <p className="text-[#A0ADB8] text-[14px] font-medium tracking-wide">
                AI-powered health-aware cooking assistant
              </p>
            </div>

            <div className="flex flex-wrap gap-2 justify-center md:justify-start">
              {[
                { label: 'Health aware recipes.', color: 'border-green-500/30 text-green-400 bg-green-500/5' },
                { label: 'Smart grocery list', color: 'border-orange-500/30 text-orange-400 bg-orange-500/5' },
                { label: 'Meal planning', color: 'border-purple-500/30 text-purple-400 bg-purple-500/5' },
                { label: 'Smart delivery links.', color: 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5' }
              ].map((tag, i) => (
                <div 
                  key={i}
                  className={cn(
                    "px-4 py-1.5 rounded-full border text-[11px] font-bold tracking-tight",
                    tag.color
                  )}
                >
                  {tag.label}
                </div>
              ))}
            </div>

            <div className="pt-6">
              <p className="text-[12px] font-bold text-white/20 tracking-[0.2em] uppercase animate-pulse">
                Eat Safer. Cook Smarter.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
