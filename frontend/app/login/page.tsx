'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GraduationCap, Loader2, ArrowLeft, ShieldCheck, User } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/auth-provider';

export default function LoginPage() {
  const router = useRouter();
  const { login, demoLogin, demoLoginEnabled } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [quickRole, setQuickRole] = useState<'admin' | 'student' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const loggedUser = await login(email, password);
      router.push(loggedUser.role === 'admin' ? '/admin' : '/chat');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (role: 'admin' | 'student') => {
    setQuickRole(role);
    setError(null);
    try {
      const loggedUser = await demoLogin(role);
      router.push(loggedUser.role === 'admin' ? '/admin' : '/chat');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quick login failed.');
    } finally {
      setQuickRole(null);
    }
  };

  const isBusy = loading || quickRole !== null;

  return (
    <div className="obsidian-canvas flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12">
      <div className="glass-orb-layer" aria-hidden="true">
        <div className="glass-orb-1" />
        <div className="glass-orb-2" />
      </div>
      <div className="obsidian-grid" aria-hidden="true" />
      <Link
        href="/chat"
        className="relative z-10 mb-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to CampusGPT Chat
      </Link>

      <Card className="relative z-10 w-full max-w-md shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-black/10 bg-black/[0.04] text-foreground dark:border-white/[0.16] dark:bg-white/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
            <GraduationCap className="h-5 w-5" />
          </div>
          <CardTitle className="platinum-text text-xl tracking-tight">Sign in to CampusGPT</CardTitle>
          <CardDescription>
            Student &amp; Administrator portal for Campus Institute of Technology (CIT)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Quick Login Section (automatically hidden when disabled in production) */}
          {demoLoginEnabled && (
            <>
              <div className="mb-5 space-y-2.5">
                <p className="text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Quick Access
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleQuickLogin('student')}
                    disabled={isBusy}
                    className="h-10 border-primary/25 hover:border-primary/60 hover:bg-accent"
                  >
                    {quickRole === 'student' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <User className="h-4 w-4 text-primary" />
                    )}
                    <span>User Login</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleQuickLogin('admin')}
                    disabled={isBusy}
                    className="h-10 border-primary/25 hover:border-primary/60 hover:bg-accent"
                  >
                    {quickRole === 'admin' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-primary" />
                    )}
                    <span>Admin Login</span>
                  </Button>
                </div>
              </div>

              <div className="relative mb-5">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase tracking-wider">
                  <span className="bg-card/80 px-2.5 text-muted-foreground backdrop-blur-sm">or sign in with email</span>
                </div>
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium text-foreground">
                Email Address
              </label>
              <Input
                id="email"
                type="email"
                required
                placeholder="you@cit.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isBusy}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-medium text-foreground">
                Password
              </label>
              <Input
                id="password"
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isBusy}
              />
            </div>

            {error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isBusy}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            New student?{' '}
            <Link href="/register" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>

          <div className="mt-4 rounded-lg border border-border bg-muted/50 p-3 text-[11px] text-muted-foreground">
            <p className="font-semibold text-foreground">Need Help Signing In?</p>
            <p className="mt-1">
              Use your Campus Institute of Technology (CIT) email and password, or return to chat
              to continue as a visitor.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
