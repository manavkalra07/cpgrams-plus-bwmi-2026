import Link from "next/link";

export default function Footer() {
  return <footer className="border-t border-slate-200 bg-[#f6f7f4]"><div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between"><div><p className="text-sm font-black">CPGRAMZ<span className="text-blue-600">+</span></p><p className="mt-1 text-xs text-slate-500">A citizen grievance experience prototype.</p></div><div className="flex flex-wrap gap-5 text-xs font-bold text-slate-500"><Link href="/how-it-works" className="hover:text-slate-950">How it works</Link><Link href="/help" className="hover:text-slate-950">Help</Link><Link href="/privacy" className="hover:text-slate-950">Privacy</Link></div></div></footer>;
}
