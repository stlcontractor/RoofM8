import { useState, useEffect, useCallback, useRef } from "react";
import { Satellite, MapPin, FileText, CreditCard, ArrowRight, Shield, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import { MapPreview } from "@/components/map-preview";

export default function RoofPublic() {
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [showIncludes, setShowIncludes] = useState(false);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [browserKey, setBrowserKey] = useState("");
  const geocodeTimer = useRef<ReturnType<typeof setTimeout>>();
  const { toast } = useToast();


  const cancelled = new URLSearchParams(window.location.search).get("cancelled");

  useEffect(() => {
    fetch("/api/public/google-places-key")
      .then((r) => r.json())
      .then((data: { key: string }) => {
        if (data.key) setBrowserKey(data.key);
      })
      .catch(() => {});
  }, []);

  const geocodeFallback = useCallback((addr: string) => {
    if (!addr || addr.trim().length < 5) return;
    clearTimeout(geocodeTimer.current);
    geocodeTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/public/geocode?address=${encodeURIComponent(addr.trim())}`);
        if (res.ok) {
          const data = await res.json();
          if (data.lat && data.lng) {
            setCoordinates({ lat: data.lat, lng: data.lng });
          }
        }
      } catch {}
    }, 600);
  }, []);

  const handleCoordinates = useCallback((coords: { lat: number; lng: number } | null) => {
    setCoordinates(coords);
    if (coords) {
      clearTimeout(geocodeTimer.current);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !address) {
      toast({ title: "Please fill in all fields", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/public/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, address }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Checkout failed");
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      toast({ title: err.message || "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.title = "Skywalk — Instant Satellite Roof Measurements";
  }, []);

  return (
    <>
      <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <header className="px-4 py-4 flex items-center justify-between max-w-2xl mx-auto">
          <a href="/" className="flex items-center gap-2 no-underline" data-testid="link-logo-home">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
              <Satellite className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-foreground">Skywalk</span>
          </a>
          <a href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-login">
            Pro Login
          </a>
        </header>

        <main className="px-4 pb-12 max-w-2xl mx-auto">
          <section className="text-center pt-8 pb-10">
            <div className="inline-flex items-center gap-1.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-medium px-3 py-1 rounded-full mb-4">
              <Satellite className="w-3 h-3" />
              Satellite-powered measurements
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground leading-tight mb-3">
              Measure Any Roof<br />
              <span className="text-blue-600 dark:text-blue-400">From Your Phone</span>
            </h1>
            <p className="text-muted-foreground text-base sm:text-lg max-w-md mx-auto">
              Enter an address, get a complete roof measurement report with area breakdown, pitch analysis, and materials estimate.
            </p>
          </section>

          {cancelled && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 text-sm text-amber-800 dark:text-amber-200 text-center mb-6" data-testid="text-cancelled">
              Payment was cancelled. You can try again below.
            </div>
          )}

          <Card className="shadow-lg border-0 bg-white dark:bg-slate-800 mb-8">
            <div className="h-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-t-xl" />
            <CardContent className="p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">
                    Email Address
                  </label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    data-testid="input-email"
                    className="h-12 text-base"
                  />
                  <p className="text-xs text-muted-foreground mt-1">We'll send a receipt to this address</p>
                </div>

                <div>
                  <label htmlFor="address" className="block text-sm font-medium text-foreground mb-1.5">
                    Property Address
                  </label>
                  <AddressAutocomplete
                    id="address"
                    placeholder="123 Main St, City, State ZIP"
                    value={address}
                    onChange={(val) => {
                      setAddress(val);
                    }}
                    onCoordinates={handleCoordinates}
                    onBlur={() => {
                      if (address && !coordinates) {
                        geocodeFallback(address);
                      }
                    }}
                    required
                    data-testid="input-address"
                    className="h-12 text-base"
                  />
                  {coordinates && browserKey && (
                    <MapPreview
                      lat={coordinates.lat}
                      lng={coordinates.lng}
                      apiKey={browserKey}
                      className="mt-2"
                    />
                  )}
                </div>

                <div className="bg-slate-50 dark:bg-slate-700/50 rounded-lg overflow-hidden">
                  <div className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">Roof Measurement Report</p>
                      <p className="text-xs text-muted-foreground">One-time payment</p>
                    </div>
                    <span className="text-2xl font-bold text-foreground">$50</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIncludes(!showIncludes)}
                    className="w-full flex items-center justify-center gap-1 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-600/50 transition-colors border-t border-border/30"
                    data-testid="button-whats-included"
                  >
                    What's included
                    {showIncludes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  {showIncludes && (
                    <div className="px-4 pb-4 space-y-2 border-t border-border/30" data-testid="list-whats-included">
                      {[
                        "Total roof area with per-face breakdown",
                        "Pitch angle analysis for every face",
                        "Materials estimate (4 material types)",
                        "Linear measurements (ridge, hip, valley, eave, rake)",
                        "Waste factor calculations",
                        "Satellite imagery overlay",
                        "Downloadable PDF report",
                        "Shareable report link",
                      ].map((item, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <CheckCircle className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                          <span className="text-xs text-foreground">{item}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 text-base font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                  data-testid="button-checkout"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4" />
                      Get Your Roof Report
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  )}
                </Button>

                <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Shield className="w-3 h-3" />
                  Secure payment via Stripe
                </div>
              </form>
            </CardContent>
          </Card>

          <section className="space-y-4 mb-10">
            <h2 className="text-lg font-semibold text-foreground text-center">What You Get</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: MapPin, title: "Area Breakdown", desc: "Every roof face measured with sq ft and orientation" },
                { icon: Satellite, title: "Pitch Analysis", desc: "Accurate pitch degrees and multiplier factors for each face" },
                { icon: FileText, title: "Materials Estimate", desc: "Shingles, underlayment, ridge cap, drip edge, and more" },
              ].map((item, i) => (
                <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-border/50 p-4 text-center">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center mx-auto mb-3">
                    <item.icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground mb-1">{item.title}</h3>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 mb-8">
            <h2 className="text-lg font-semibold text-foreground text-center">How It Works</h2>
            {[
              { step: "1", text: "Enter the property address" },
              { step: "2", text: "Pay $50 via secure checkout" },
              { step: "3", text: "Get your report instantly — view and download as PDF" },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 bg-white dark:bg-slate-800 rounded-lg border border-border/50 px-4 py-3">
                <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                  {item.step}
                </div>
                <p className="text-sm text-foreground">{item.text}</p>
              </div>
            ))}
          </section>

          <div className="text-center space-y-2">
            <p className="text-xs text-muted-foreground">
              Measurements powered by Google Solar API satellite data.
            </p>
            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <a href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</a>
              <span>·</span>
              <a href="/login" className="hover:text-foreground transition-colors">Pro Login</a>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
