"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  CheckCircle2,
  Leaf,
  Clock,
  Shield,
  Scissors,
  Shovel,
  Menu,
  X,
  Camera,
  MessageCircle,
  CreditCard,
  Sparkles,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/components/toast-provider";
import {
  clearAuthSession,
  getAuthToken,
  getDashboardPathForRole,
  getStoredUser,
} from "@/lib/api";

const SERVICE_CARDS = [
  {
    id: "mowing",
    title: "Lawn Mowing",
    price: "$45",
    unit: "starting",
    description:
      "Clean, even cut across front and backyard, string trimming around edges, and clippings blown off walkways.",
    icon: Leaf,
    highlights: ["Full lawn mow & trim", "Sidewalk blow-off", "Photo proof on completion"],
    popular: true,
  },
  {
    id: "edging",
    title: "Detail Edging",
    price: "+$15",
    unit: "add-on",
    description:
      "Razor-sharp vertical edges along driveways, curbs, sidewalks, and garden beds for standout curb appeal.",
    icon: Scissors,
    highlights: ["Driveway & walkway lines", "Bed border definition", "Debris sweep-up"],
    popular: false,
  },
  {
    id: "weeding",
    title: "Bed Weeding",
    price: "+$25",
    unit: "add-on",
    description:
      "Hand-pulling and removal of weeds from flower beds, mulch zones, and patio cracks so plants can thrive.",
    icon: Shovel,
    highlights: ["Root-level weed removal", "Flower & mulch bed care", "Bagged disposal"],
    popular: false,
  },
];

export default function Home() {
  const { toast } = useToast();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [dashboardUrl, setDashboardUrl] = useState("/dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    setIsLoggedIn(!!token);
    if (token) {
      const user = getStoredUser();
      setDashboardUrl(getDashboardPathForRole(user?.role));
    }
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    setIsLoggedIn(false);
    setMobileMenuOpen(false);
    toast.info("Signed out successfully.");
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-display font-bold text-xl text-primary">
            <Leaf className="h-6 w-6" />
            <span>Edger</span>
          </Link>

          <nav className="hidden md:flex gap-6 text-sm font-medium text-muted-foreground">
            <Link href="#how-it-works" className="hover:text-primary transition-colors">
              How it Works
            </Link>
            <Link href="#services" className="hover:text-primary transition-colors">
              Services &amp; Pricing
            </Link>
            <Link href="/provider" className="hover:text-primary transition-colors">
              Become a Provider
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            {isLoggedIn ? (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={dashboardUrl}>Dashboard</Link>
                </Button>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link href="/login">Log in</Link>
              </Button>
            )}
            <Button size="sm" asChild>
              <Link href="/request">Get Started</Link>
            </Button>
          </div>

          <div className="flex md:hidden items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-background px-4 py-4 space-y-3 shadow-lg">
            <nav className="flex flex-col gap-2 text-sm font-medium">
              <Link
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-muted transition-colors"
              >
                How it Works
              </Link>
              <Link
                href="#services"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-muted transition-colors"
              >
                Services &amp; Pricing
              </Link>
              <Link
                href="/provider"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-muted transition-colors"
              >
                Become a Provider
              </Link>
            </nav>
            <div className="flex flex-col gap-2 pt-2 border-t">
              {isLoggedIn ? (
                <>
                  <Button variant="secondary" className="w-full" asChild>
                    <Link href={dashboardUrl} onClick={() => setMobileMenuOpen(false)}>
                      Go to Dashboard
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full" onClick={handleLogout}>
                    Log out
                  </Button>
                </>
              ) : (
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                    Log in
                  </Link>
                </Button>
              )}
              <Button className="w-full" asChild>
                <Link href="/request" onClick={() => setMobileMenuOpen(false)}>
                  Book a Service
                </Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative py-20 md:py-28 overflow-hidden bg-gradient-to-b from-green-50/90 via-white to-white dark:from-green-950/25 dark:via-background dark:to-background">
          <div className="container relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mx-auto max-w-3xl text-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary mb-6">
                <Sparkles className="h-3.5 w-3.5" />
                On-demand neighborhood lawncare
              </div>
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.5 }}
                className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl mb-6"
              >
                Lawncare, <span className="text-primary">simplified.</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.5 }}
                className="text-base sm:text-lg text-muted-foreground mb-8 max-w-2xl mx-auto"
              >
                Get your lawn mowed, edged, and looking spotless with just a few taps.
                Vetted local pros, upfront pricing, live messaging, and photo proof before you pay.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, duration: 0.5 }}
                className="flex flex-col sm:flex-row gap-3 justify-center"
              >
                <Button size="lg" className="w-full sm:w-auto gap-2 group min-h-11" asChild>
                  <Link href="/request">
                    Book a Service{" "}
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" className="w-full sm:w-auto min-h-11" asChild>
                  <Link href="/provider">Earn as a Provider</Link>
                </Button>
              </motion.div>

              {/* Compact Trust Strip */}
              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="h-4 w-4 text-primary" /> After-photo verification
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4 text-primary" /> Direct pro messaging
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4 text-primary" /> Pay via Cash, Venmo, or Card
                </span>
              </div>
            </motion.div>
          </div>

          <div className="pointer-events-none absolute top-0 -left-4 w-72 h-72 bg-green-200 dark:bg-green-900 rounded-full mix-blend-multiply dark:mix-blend-screen filter blur-3xl opacity-30 animate-blob" />
          <div className="pointer-events-none absolute top-0 -right-4 w-72 h-72 bg-emerald-200 dark:bg-emerald-900 rounded-full mix-blend-multiply dark:mix-blend-screen filter blur-3xl opacity-30 animate-blob animation-delay-2000" />
        </section>

        {/* How it works */}
        <section id="how-it-works" className="py-16 md:py-24 bg-background border-t">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-display text-3xl font-bold tracking-tight mb-3">
                How Edger Works
              </h2>
              <p className="text-muted-foreground">
                From booking to spotless turf in three straightforward steps.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  icon: Clock,
                  step: "01",
                  title: "Book Instantly",
                  desc: "Pick your services, enter your address and date, and set your offer price in seconds.",
                },
                {
                  icon: Shield,
                  step: "02",
                  title: "Matched with Local Pros",
                  desc: "Nearby rated providers accept your job, message you directly, and show up on schedule.",
                },
                {
                  icon: CheckCircle2,
                  step: "03",
                  title: "Verify & Pay Securely",
                  desc: "Review after-service photos right in your dashboard and pay via Cash, Venmo, or Card.",
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1, duration: 0.45 }}
                    className="relative flex flex-col items-center text-center p-6 rounded-xl border bg-card text-card-foreground shadow-sm"
                  >
                    <span className="absolute top-4 right-4 text-xs font-mono text-muted-foreground/60">
                      {item.step}
                    </span>
                    <div className="p-3 rounded-full bg-primary/10 mb-4">
                      <Icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-display text-xl font-bold mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Services & Pricing */}
        <section id="services" className="py-16 md:py-24 bg-slate-50/70 dark:bg-muted/20 border-t">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-display text-3xl font-bold tracking-tight mb-3">
                Services &amp; Transparent Pricing
              </h2>
              <p className="text-muted-foreground">
                Bundle services together or customize your offer price to match your yard size.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {SERVICE_CARDS.map((svc, idx) => {
                const Icon = svc.icon;
                return (
                  <motion.div
                    key={svc.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1, duration: 0.45 }}
                    className={`relative flex flex-col rounded-xl border p-6 bg-card text-card-foreground shadow-sm transition-shadow hover:shadow-md ${
                      svc.popular ? "border-primary ring-1 ring-primary/20" : ""
                    }`}
                  >
                    {svc.popular && (
                      <span className="absolute -top-3 left-6 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">
                        Most Popular
                      </span>
                    )}
                    <div className="flex items-center justify-between mb-4">
                      <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="text-right">
                        <span className="font-display text-2xl font-extrabold">{svc.price}</span>
                        <span className="block text-xs text-muted-foreground">{svc.unit}</span>
                      </div>
                    </div>
                    <h3 className="font-display text-xl font-bold mb-2">{svc.title}</h3>
                    <p className="text-sm text-muted-foreground mb-5 flex-1">{svc.description}</p>
                    <ul className="space-y-2 mb-6 text-sm">
                      {svc.highlights.map((h) => (
                        <li key={h} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant={svc.popular ? "default" : "outline"}
                      className="w-full"
                      asChild
                    >
                      <Link href={`/request?service=${svc.id}`}>Book {svc.title}</Link>
                    </Button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 bg-primary text-primary-foreground">
          <div className="container text-center">
            <h2 className="font-display text-3xl font-bold mb-4">
              Ready to reclaim your weekend?
            </h2>
            <p className="text-lg opacity-90 mb-8 max-w-2xl mx-auto">
              Stop sweating over your lawn. Let Edger handle the hard work while you enjoy your free time.
            </p>
            <Button size="lg" variant="secondary" className="gap-2 min-h-11" asChild>
              <Link href="/request">
                Get Started Now <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="py-8 border-t text-sm text-muted-foreground bg-background">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Leaf className="h-4 w-4 text-primary" />
            <span>Edger</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="#how-it-works" className="hover:text-primary transition-colors">
              How it Works
            </Link>
            <Link href="#services" className="hover:text-primary transition-colors">
              Services
            </Link>
            <Link href="/provider" className="hover:text-primary transition-colors">
              Providers
            </Link>
          </div>
          <p>&copy; {new Date().getFullYear()} Edger. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
