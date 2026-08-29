"use client";
/* eslint-disable @next/next/no-html-link-for-pages */

import { Menu, X } from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-8">
        
        {/* Logo */}
        <a href="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-lg font-bold text-white">
            C+
          </div>

          <div>
            <div className="text-lg font-bold tracking-tight text-slate-950">
              CPGRAMZ<span className="text-blue-600">+</span>
            </div>

            <div className="hidden text-[10px] font-medium uppercase tracking-widest text-slate-500 sm:block">
              Citizen Grievance Assistant
            </div>
          </div>
        </a>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-8 md:flex">
          <a
            href="#how-it-works"
            className="text-sm font-medium text-slate-600 transition hover:text-slate-950"
          >
            How it works
          </a>

          <a
            href="#help"
            className="text-sm font-medium text-slate-600 transition hover:text-slate-950"
          >
            Help
          </a>

          <button className="text-sm font-medium text-slate-600 transition hover:text-slate-950">
            English
          </button>

          <a
            href="/login"
            className="text-sm font-semibold text-slate-700 transition hover:text-slate-950"
          >
            Login
          </a>

          <a
            href="/signup"
            className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Sign Up
          </a>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
        >
          {mobileMenuOpen ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Menu className="h-6 w-6" aria-hidden="true" />
          )}
        </button>
      </nav>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-6 py-5 md:hidden">
          <div className="flex flex-col gap-4">
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm font-medium text-slate-700"
            >
              How it works
            </a>

            <a
              href="#help"
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm font-medium text-slate-700"
            >
              Help
            </a>

            <button className="text-left text-sm font-medium text-slate-700">
              English
            </button>

            <a
              href="/login"
              className="text-sm font-semibold text-slate-700"
            >
              Login
            </a>

            <a
              href="/signup"
              className="rounded-full bg-slate-950 px-5 py-3 text-center text-sm font-semibold text-white"
            >
              Sign Up
            </a>
          </div>
        </div>
      )}
    </header>
  );
}