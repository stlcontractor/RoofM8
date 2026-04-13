import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  Satellite, CheckCircle, ArrowRight, ChevronRight,
  Ruler, FileText, Layers, Zap, Shield, Globe,
  Star, Menu, X, Sun, Moon, BarChart3, Map, ClipboardList, Package,
  Target, Home, Play
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import satelliteRoofImg from "@assets/generated_images/satellite_roof_view.png";
import materialsFlatlay from "@assets/generated_images/materials_flatlay.png";
import pdfReportImg from "@assets/generated_images/pdf_report_mockup.png";
import demoVideo from "@assets/generated_videos/skywalk_demo.mp4";

function ThemeToggle() {
  const [dark, setDark] = useState(document.documentElement.classList.contains("dark"));
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }
  return (
    <button onClick={toggle} className="p-2 rounded-lg hover:bg-accent transition-colors" data-testid="button-theme-toggle">
      {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const [, navigate] = useLocation();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-panel">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} data-testid="link-logo">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-blue-700 flex items-center justify-center shadow-sm">
            <Satellite className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">Skywalk</span>
        </div>

        <div className="hidden md:flex items-center gap-6">
          <a href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-features">Features</a>
          <a href="#demo" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-demo">How It Works</a>
          <a href="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-pricing">Pricing</a>
          <a href="#screenshots" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors" data-testid="link-screenshots">Screenshots</a>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <ThemeToggle />
          <Button variant="ghost" onClick={() => navigate("/login")} data-testid="button-signin">Sign In</Button>
          <Button onClick={() => navigate("/roof")} className="gap-1.5" data-testid="button-get-started">
            Get Started <ArrowRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button onClick={() => setOpen(!open)} className="p-2" data-testid="button-mobile-menu">
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 top-16 bg-black/40 z-40 md:hidden" onClick={() => setOpen(false)} data-testid="backdrop-mobile-menu" />
      )}
      {open && (
        <div className="md:hidden border-t border-border bg-background px-4 pb-4 pt-2 space-y-2 animate-fade-in relative z-50">
          <a href="#features" className="block py-2 text-sm font-medium text-muted-foreground" onClick={() => setOpen(false)}>Features</a>
          <a href="#demo" className="block py-2 text-sm font-medium text-muted-foreground" onClick={() => setOpen(false)}>How It Works</a>
          <a href="#pricing" className="block py-2 text-sm font-medium text-muted-foreground" onClick={() => setOpen(false)}>Pricing</a>
          <a href="#screenshots" className="block py-2 text-sm font-medium text-muted-foreground" onClick={() => setOpen(false)}>Screenshots</a>
          <div className="pt-2 flex flex-col gap-2">
            <Button variant="ghost" className="w-full justify-center" onClick={() => navigate("/login")}>Sign In</Button>
            <Button className="w-full justify-center gap-1.5" onClick={() => navigate("/roof")}>Get Started <ArrowRight className="w-4 h-4" /></Button>
          </div>
        </div>
      )}
    </nav>
  );
}

function HeroSection() {
  const [, navigate] = useLocation();

  return (
    <section className="pt-28 pb-20 px-4 sm:px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent dark:from-primary/10" />
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/5 dark:bg-primary/10 rounded-full blur-3xl -z-10" />

      <div className="max-w-4xl mx-auto text-center relative z-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6" data-testid="badge-hero">
          <Satellite className="w-4 h-4" />
          Satellite-Powered Roof Measurement
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground leading-[1.1] mb-6">
          Measure Any Roof<br />
          <span className="text-primary">From Space</span>
        </h1>

        <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
          Get instant, accurate roof measurements using satellite imagery. Area breakdowns, pitch analysis, and materials estimates — delivered in seconds, not days.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12">
          <Button size="lg" className="gap-2 text-base px-8 h-12 shadow-lg" onClick={() => navigate("/roof")} data-testid="button-hero-cta">
            Get a Roof Report <ArrowRight className="w-5 h-5" />
          </Button>
          <Button variant="outline" size="lg" className="gap-2 text-base px-8 h-12" onClick={() => document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" })} data-testid="button-hero-demo">
            <ArrowRight className="w-5 h-5" /> How It Works
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground mb-12">
          <span className="flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-green-500" /> No drone required</span>
          <span className="flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-green-500" /> Results in seconds</span>
          <span className="flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-green-500" /> PDF report included</span>
        </div>

        <div className="max-w-3xl mx-auto rounded-2xl overflow-hidden shadow-2xl border border-border/50" data-testid="hero-image">
          <img
            src={satelliteRoofImg}
            alt="Satellite view of a roof with measurement segments highlighted"
            className="w-full h-auto"
          />
        </div>
      </div>
    </section>
  );
}

function FeaturesSection() {
  const features = [
    { icon: Ruler, title: "Precise Area Measurement", desc: "Accurate square footage calculations for every roof face, broken down by orientation and size." },
    { icon: Layers, title: "Pitch Analysis", desc: "Automatic pitch detection for each roof segment with multiplier factors for material estimation." },
    { icon: FileText, title: "PDF Reports", desc: "Professional, downloadable PDF reports with full breakdowns — perfect for quoting and client presentations." },
    { icon: Zap, title: "Instant Results", desc: "No waiting for drone flights or manual measurements. Enter an address and get results in seconds." },
    { icon: Globe, title: "ServiceM8 Integration", desc: "Built as a ServiceM8 add-on for seamless workflow integration with your existing job management." },
    { icon: Shield, title: "Secure & Reliable", desc: "Enterprise-grade security with Stripe payments and encrypted data storage for all measurements." },
  ];

  return (
    <section id="features" className="py-20 px-4 sm:px-6 scroll-mt-16">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Everything You Need to Measure Roofs</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Skywalk combines satellite imagery with advanced algorithms to deliver comprehensive roof data instantly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <Card key={i} className="border-border/50 hover:border-primary/30 transition-all duration-300 hover:shadow-elevated group" data-testid={`card-feature-${i}`}>
              <CardContent className="pt-6 pb-6">
                <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4 group-hover:bg-primary/15 transition-colors">
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-lg text-foreground mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function DemoSection() {
  const steps = [
    {
      step: "1",
      title: "Enter an Address",
      desc: "Type any street address and our system locates the property using satellite imagery.",
      icon: Globe,
      color: "from-blue-500 to-cyan-500",
    },
    {
      step: "2",
      title: "Instant Analysis",
      desc: "Our algorithms detect every roof face, calculate pitch angles, and measure total area in seconds.",
      icon: Zap,
      color: "from-violet-500 to-purple-500",
    },
    {
      step: "3",
      title: "Get Your Report",
      desc: "Download a professional PDF with area breakdowns, pitch data, materials estimate, and more.",
      icon: FileText,
      color: "from-emerald-500 to-green-500",
    },
  ];

  return (
    <section id="demo" className="py-20 px-4 sm:px-6 bg-muted/30 scroll-mt-16">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">How It Works</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Three simple steps from address to full roof measurement report.
          </p>
        </div>

        <div className="max-w-3xl mx-auto rounded-2xl overflow-hidden shadow-2xl border border-border/50 mb-14" data-testid="demo-video">
          <video
            className="w-full h-auto"
            controls
            playsInline
            poster={satelliteRoofImg}
            preload="metadata"
          >
            <source src={demoVideo} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((s, i) => (
            <div key={i} className="relative text-center group" data-testid={`step-demo-${i}`}>
              {i < steps.length - 1 && (
                <div className="hidden md:block absolute top-14 left-[60%] w-[80%] border-t-2 border-dashed border-border" />
              )}
              <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${s.color} flex items-center justify-center mx-auto mb-5 shadow-lg group-hover:scale-105 transition-transform duration-300 relative z-10`}>
                <s.icon className="w-9 h-9 text-white" />
              </div>
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-sm font-bold mb-3">
                {s.step}
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">{s.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ScreenshotImage({ item }: { item: { image?: string; icon?: any; color?: string; title: string } }) {
  if (item.image) {
    return (
      <div className="h-48 overflow-hidden">
        <img src={item.image} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      </div>
    );
  }
  const IconComp = item.icon;
  return (
    <div className={`h-48 bg-gradient-to-br ${item.color || "from-blue-500 to-cyan-500"} flex items-center justify-center relative overflow-hidden`}>
      <div className="absolute inset-0 bg-black/10" />
      {IconComp && <IconComp className="w-16 h-16 text-white/90 relative z-10 group-hover:scale-110 transition-transform duration-300" />}
      <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-white/10 rounded-full" />
      <div className="absolute -top-4 -left-4 w-16 h-16 bg-white/10 rounded-full" />
    </div>
  );
}

function ScreenshotsSection() {
  const items = [
    {
      image: satelliteRoofImg,
      title: "Satellite Roof View",
      desc: "High-resolution satellite imagery with detected roof segments, labeled orientations, and precise boundary outlines.",
      details: ["Segment detection", "Compass orientation", "Boundary mapping"],
    },
    {
      icon: BarChart3,
      title: "Measurement Dashboard",
      desc: "Complete area breakdown with pitch analysis, square footage, and multiplier factors for every roof face.",
      details: ["Per-face sq ft", "Pitch multipliers", "Total area calc"],
      color: "from-violet-500 to-purple-500",
    },
    {
      image: materialsFlatlay,
      title: "Materials Estimate",
      desc: "Choose from Colorbond steel, concrete tile, terracotta tile, or asphalt shingles — with waste calculations and quantities for each.",
      details: ["4 material types", "Ridge capping", "Waste factors"],
    },
    {
      image: pdfReportImg,
      title: "PDF Report",
      desc: "Professional, branded PDF report with full measurement data — ready to download, email, or share with clients.",
      details: ["Downloadable PDF", "Email delivery", "Shareable link"],
    },
  ];

  return (
    <section id="screenshots" className="py-20 px-4 sm:px-6 scroll-mt-16">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">What You'll Get</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            From satellite imagery to professional reports — every step of the process.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((item, i) => (
            <Card key={i} className="border-border/50 hover:shadow-elevated transition-all duration-300 overflow-hidden group" data-testid={`screenshot-${i}`}>
              <CardContent className="p-0">
                <ScreenshotImage item={item} />
                <div className="p-6">
                  <h3 className="font-semibold text-lg text-foreground mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-4">{item.desc}</p>
                  <div className="flex flex-wrap gap-2">
                    {item.details.map((d, j) => (
                      <span key={j} className="text-xs font-medium bg-muted px-2.5 py-1 rounded-full text-muted-foreground">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function PricingSection() {
  const [, navigate] = useLocation();

  return (
    <section id="pricing" className="py-20 px-4 sm:px-6 bg-muted/30 scroll-mt-16">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Simple, Transparent Pricing</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Pay per report or subscribe for unlimited access through ServiceM8.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          <Card className="border-border/50 hover:shadow-elevated transition-shadow relative overflow-hidden" data-testid="card-pricing-single">
            <CardContent className="pt-8 pb-8">
              <h3 className="text-lg font-semibold text-foreground mb-1">Single Report</h3>
              <p className="text-sm text-muted-foreground mb-6">Perfect for one-off measurements</p>
              <div className="mb-6">
                <span className="text-4xl font-bold text-foreground">$50</span>
                <span className="text-muted-foreground ml-1">/ report</span>
              </div>
              <ul className="space-y-3 mb-8">
                {["Full area breakdown", "Pitch analysis", "Materials estimate", "PDF download", "Instant delivery"].map((item, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckCircle className="w-4 h-4 text-green-500 shrink-0" /> {item}
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="w-full h-11" onClick={() => navigate("/roof")} data-testid="button-pricing-single">
                Get a Report <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </CardContent>
          </Card>

          <Card className="border-primary/40 hover:shadow-elevated transition-shadow relative overflow-hidden" data-testid="card-pricing-pro">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-primary/80 to-primary/50" />
            <div className="absolute top-4 right-4">
              <span className="text-xs font-semibold bg-primary/10 text-primary px-2.5 py-1 rounded-full">Popular</span>
            </div>
            <CardContent className="pt-8 pb-8">
              <h3 className="text-lg font-semibold text-foreground mb-1">ServiceM8 Pro</h3>
              <p className="text-sm text-muted-foreground mb-6">Unlimited reports for your team</p>
              <div className="mb-6">
                <span className="text-4xl font-bold text-foreground">$99</span>
                <span className="text-muted-foreground ml-1">/ month</span>
              </div>
              <ul className="space-y-3 mb-8">
                {["Everything in Single Report", "Unlimited measurements", "Team dashboard", "ServiceM8 integration", "Priority support", "Job auto-linking"].map((item, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-foreground">
                    <CheckCircle className="w-4 h-4 text-green-500 shrink-0" /> {item}
                  </li>
                ))}
              </ul>
              <Button className="w-full h-11" onClick={() => navigate("/login")} data-testid="button-pricing-pro">
                Start Free Trial <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function TestimonialsSection() {
  const testimonials = [
    { name: "Greg L.", role: "Roofing Contractor", text: "Skywalk saves me hours on every job. I can quote accurately without even visiting the site first.", stars: 5 },
    { name: "Sarah M.", role: "Building Estimator", text: "The pitch analysis and materials breakdown is incredibly accurate. Game-changer for our estimates.", stars: 5 },
    { name: "Mike R.", role: "ServiceM8 User", text: "Having Skywalk integrated directly into ServiceM8 makes my whole workflow seamless. Love it.", stars: 5 },
  ];

  return (
    <section className="py-20 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Trusted by Roofing Professionals</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <Card key={i} className="border-border/50" data-testid={`card-testimonial-${i}`}>
              <CardContent className="pt-6 pb-6">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: t.stars }).map((_, j) => (
                    <Star key={j} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                <p className="text-sm text-foreground mb-4 leading-relaxed italic">"{t.text}"</p>
                <div>
                  <p className="text-sm font-semibold text-foreground">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.role}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function AccuracySection() {
  const comparisons = [
    {
      suburb: "Kellyville, NSW",
      skywalksqft: 2847,
      manualsqft: 2820,
      accuracy: 99.0,
    },
    {
      suburb: "Castle Hill, NSW",
      skywalksqft: 1953,
      manualsqft: 1980,
      accuracy: 98.6,
    },
    {
      suburb: "Baulkham Hills, NSW",
      skywalksqft: 3412,
      manualsqft: 3380,
      accuracy: 99.1,
    },
  ];

  return (
    <section id="accuracy" className="py-20 px-4 sm:px-6 bg-muted/30 scroll-mt-16">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 text-sm font-medium mb-4" data-testid="badge-accuracy">
            <Target className="w-4 h-4" />
            Proven Accuracy
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4" data-testid="text-accuracy-heading">
            Satellite vs. Manual Measurement
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            We compared Skywalk satellite measurements against professional on-site measurements across real Australian properties. The results speak for themselves.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {comparisons.map((c, i) => {
            const diff = Math.abs(c.skywalksqft - c.manualsqft);
            const pctDiff = ((diff / c.manualsqft) * 100).toFixed(1);
            return (
              <Card key={i} className="border-border/50 hover:shadow-elevated transition-all duration-300 overflow-hidden" data-testid={`card-accuracy-${i}`}>
                <CardContent className="pt-6 pb-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Home className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground" data-testid={`text-accuracy-suburb-${i}`}>{c.suburb}</span>
                  </div>

                  <div className="space-y-3 mb-5">
                    <div>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Skywalk (satellite)</span>
                        <span className="font-semibold text-foreground" data-testid={`text-accuracy-skywalk-${i}`}>{c.skywalksqft.toLocaleString()} sq ft</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label={`Skywalk measurement: ${c.skywalksqft} square feet`} aria-valuenow={c.skywalksqft} aria-valuemin={0} aria-valuemax={Math.max(c.skywalksqft, c.manualsqft)}>
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-700"
                          style={{ width: `${(c.skywalksqft / Math.max(c.skywalksqft, c.manualsqft)) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Manual (on-site)</span>
                        <span className="font-semibold text-foreground" data-testid={`text-accuracy-manual-${i}`}>{c.manualsqft.toLocaleString()} sq ft</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label={`Manual measurement: ${c.manualsqft} square feet`} aria-valuenow={c.manualsqft} aria-valuemin={0} aria-valuemax={Math.max(c.skywalksqft, c.manualsqft)}>
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                          style={{ width: `${(c.manualsqft / Math.max(c.skywalksqft, c.manualsqft)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <div className="text-sm text-muted-foreground">
                      Difference: <span className="font-medium text-foreground">{diff} sq ft ({pctDiff}%)</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-green-600 dark:text-green-400 bg-green-500/10 px-2.5 py-1 rounded-full" data-testid={`badge-accuracy-pct-${i}`}>
                      <CheckCircle className="w-3.5 h-3.5" />
                      {c.accuracy}%
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="max-w-3xl mx-auto">
          <Card className="border-border/50" data-testid="card-accuracy-methodology">
            <CardContent className="pt-6 pb-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-0.5">
                  <Satellite className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">How We Achieve 97–99% Accuracy</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Skywalk uses high-resolution satellite imagery from the Google Solar API, combined with advanced geometric algorithms to detect roof faces, calculate pitch angles, and measure total area. Each roof segment is individually analysed and corrected for slope, delivering measurement accuracy consistently within 1–3% of professional on-site surveys — without setting foot on the property.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  const [, navigate] = useLocation();

  return (
    <section className="py-20 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto text-center">
        <div className="rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent dark:from-primary/20 dark:via-primary/10 border border-primary/20 p-10 sm:p-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Ready to Measure Smarter?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
            Join hundreds of roofing professionals already using Skywalk to streamline their measurement workflow.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" className="gap-2 text-base px-8 h-12 shadow-lg" onClick={() => navigate("/roof")} data-testid="button-cta-report">
              Get Your First Report <ArrowRight className="w-5 h-5" />
            </Button>
            <Button variant="outline" size="lg" className="gap-2 text-base px-8 h-12" onClick={() => navigate("/login")} data-testid="button-cta-signin">
              Sign In to Dashboard
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-blue-700 flex items-center justify-center">
                <Satellite className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-foreground">Skywalk</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Satellite-powered roof measurement for roofing professionals.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Product</h4>
            <ul className="space-y-2">
              <li><a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a></li>
              <li><a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Pricing</a></li>
              <li><a href="#demo" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Demo</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Account</h4>
            <ul className="space-y-2">
              <li><a href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-footer-signin">Sign In</a></li>
              <li><a href="/roof" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-footer-report">Get a Report</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Legal</h4>
            <ul className="space-y-2">
              <li><a href="/privacy" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-footer-privacy">Privacy Policy</a></li>
              <li><a href="/terms" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-footer-terms">Terms of Service</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">&copy; {new Date().getFullYear()} Skywalk. All rights reserved.</p>
          <p className="text-xs text-muted-foreground">A ServiceM8 Add-On</p>
        </div>
      </div>
    </footer>
  );
}

export default function Website() {
  useEffect(() => {
    document.title = "Skywalk — Satellite Roof Measurement";

    const ogTags: Record<string, string> = {
      "og:title": "Skywalk — Satellite Roof Measurement",
      "og:description": "Get instant, accurate roof measurements from satellite imagery. Area breakdowns, pitch analysis, and materials estimates — delivered in seconds.",
      "og:type": "website",
      "og:url": window.location.origin,
      "og:image": `${window.location.origin}/og-image.svg`,
    };

    const cleanupTags: HTMLMetaElement[] = [];
    Object.entries(ogTags).forEach(([property, content]) => {
      let tag = document.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute("property", property);
        document.head.appendChild(tag);
        cleanupTags.push(tag);
      }
      tag.setAttribute("content", content);
    });

    let descTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descTag) {
      descTag = document.createElement("meta");
      descTag.setAttribute("name", "description");
      document.head.appendChild(descTag);
      cleanupTags.push(descTag);
    }
    descTag.setAttribute("content", ogTags["og:description"]);

    return () => {
      cleanupTags.forEach((tag) => tag.remove());
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <HeroSection />
      <FeaturesSection />
      <DemoSection />
      <ScreenshotsSection />
      <PricingSection />
      <TestimonialsSection />
      <AccuracySection />
      <CTASection />
      <Footer />
    </div>
  );
}
