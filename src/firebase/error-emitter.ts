'use client';

/**
 * A lightweight, browser-compatible event emitter to replace the Node.js 'events' module.
 * This prevents compilation issues in Next.js 15 Turbopack for client-side components.
 */

type Listener = (...args: any[]) => void;

class SimpleEventEmitter {
  private listeners: { [event: string]: Listener[] } = {};

  on(event: string, listener: Listener) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(listener);
  }

  off(event: string, listener: Listener) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter((l) => l !== listener);
  }

  emit(event: string, ...args: any[]) {
    if (!this.listeners[event]) return;
    this.listeners[event].forEach((l) => l(...args));
  }
}

export const errorEmitter = new SimpleEventEmitter();
