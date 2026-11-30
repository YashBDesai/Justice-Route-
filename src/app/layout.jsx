import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "JusticeRoute | AI Investigation Assistant",
  description: "Advanced investigation roadmap generation for law enforcement officers.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-900/30 via-slate-900 to-black"></div>
        <nav className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Maharashtra Police Emblem"
                className="w-10 h-10 object-contain rounded-md"
              />
              <span className="text-xl font-bold gradient-text">JusticeRoute</span>
            </Link>
            <div className="flex gap-6 text-sm text-slate-400 font-medium items-center">
              <Link href="/" className="hover:text-indigo-400 transition-colors">Strategic Dashboard</Link>
              <Link href="/FIR" className="hover:text-indigo-400 transition-colors">Case Source Intelligence</Link>
              <Link href="/roadmap" className="hover:text-indigo-400 transition-colors">Roadmap Library</Link>
            </div>
          </div>
        </nav>
        <main className="max-w-7xl mx-auto p-4 md:p-8">
          {children}
        </main>
      </body>
    </html>
  );
}
