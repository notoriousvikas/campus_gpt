import Link from 'next/link';
import { GraduationCap, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="obsidian-canvas flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center">
      <div className="glass-orb-layer" aria-hidden="true">
        <div className="glass-orb-1" />
        <div className="glass-orb-2" />
      </div>
      <div className="obsidian-grid" aria-hidden="true" />
      <div className="relative z-10 flex flex-col items-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-black/10 bg-black/[0.04] text-foreground dark:border-white/[0.16] dark:bg-white/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
        <GraduationCap className="h-6 w-6" />
      </div>
      <h1 className="platinum-text text-4xl font-bold tracking-tight">404</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We couldn&apos;t find that page. Return to the CIT Admission Assistant to continue.
      </p>
      <Link href="/chat" className="mt-6">
        <Button>
          <ArrowLeft className="h-4 w-4" />
          Back to CampusGPT
        </Button>
      </Link>
      </div>
    </div>
  );
}
