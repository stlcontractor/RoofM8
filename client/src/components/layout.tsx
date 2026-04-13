import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Hexagon, LayoutDashboard, Settings, User, AlertCircle, LogOut, Moon, Sun, Menu, X, Ruler, FileText, UserCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth();
  const [isDark, setIsDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    if (stored === "dark" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      setIsDark(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    setIsDark(!isDark);
    if (!isDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const navItems = [
    { href: "/", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/measurements", icon: Ruler, label: "Measurements" },
    { href: "/reports", icon: FileText, label: "Reports" },
    { href: "/account", icon: UserCircle, label: "Account" },
    { href: "/settings", icon: Settings, label: "Settings" },
  ];

  const measurementsUsed = user?.measurementsUsed ?? 0;
  const measurementsLimit = user?.measurementsLimit ?? 10;
  const measurementsRemaining = measurementsLimit - measurementsUsed;
  const usagePercent = Math.min((measurementsUsed / measurementsLimit) * 100, 100);
  const isOutOfMeasurements = measurementsUsed >= measurementsLimit;
  const isLow = usagePercent >= 80 && !isOutOfMeasurements;

  const pageTitle = navItems.find(n => n.href === location)?.label || "Overview";

  useEffect(() => {
    document.title = `${pageTitle} — Skywalk`;
  }, [pageTitle]);

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-card md:border-r border-b md:border-b-0 border-border/50 flex flex-col shrink-0 md:sticky md:top-0 z-40 md:h-screen">
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Hexagon className="w-5 h-5 fill-primary/20" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight text-foreground">Skywalk</h1>
              <p className="text-[10px] text-muted-foreground font-medium">Roof Measurement</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              data-testid="button-toggle-theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 md:hidden text-muted-foreground"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              data-testid="button-mobile-menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        <nav className={`flex-1 px-3 pb-4 flex-col gap-1 ${mobileMenuOpen ? "flex" : "hidden md:flex"}`}>
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <Button
                  variant={isActive ? "secondary" : "ghost"}
                  className={`w-full justify-start gap-3 h-10 text-sm ${
                    isActive ? "font-semibold bg-primary/8 text-primary" : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setMobileMenuOpen(false)}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </nav>

        <div className={`p-3 border-t border-border/40 ${mobileMenuOpen ? "block" : "hidden md:block"}`}>
          <div className="px-3 py-3 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">Measurements</span>
                <span className={`font-semibold tabular-nums ${isOutOfMeasurements ? "text-destructive" : isLow ? "text-orange-500" : "text-foreground"}`}>
                  {measurementsUsed}/{measurementsLimit}
                </span>
              </div>
              <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isOutOfMeasurements ? "bg-destructive" : isLow ? "bg-orange-500" : "bg-primary"
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground">
                {isOutOfMeasurements ? "Limit reached" : `${measurementsRemaining} remaining`}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <div className="overflow-hidden flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{user?.email}</p>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                onClick={() => logoutMutation.mutate()}
                aria-label="Log out"
                data-testid="button-logout"
              >
                <LogOut className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 bg-card/80 backdrop-blur-xl border-b border-border/40 flex items-center px-6 sticky top-0 z-30">
          <h2 className="text-sm font-semibold text-foreground" data-testid="text-page-title">
            {pageTitle}
          </h2>
        </header>
        
        <div className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto w-full animate-fade-in">
            {isOutOfMeasurements && (
              <Alert variant="destructive" className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Measurement Limit Reached</AlertTitle>
                <AlertDescription>
                  You have used all {measurementsLimit} of your allowed measurements. Please upgrade your subscription to continue.
                </AlertDescription>
              </Alert>
            )}
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
