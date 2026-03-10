import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Hexagon, LayoutDashboard, Settings, User, AlertCircle, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth();

  const navItems = [
    { href: "/", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/settings", icon: Settings, label: "Settings" },
  ];

  const measurementsRemaining = user ? user.measurementsLimit - user.measurementsUsed : 0;
  const isOutOfMeasurements = user && user.measurementsUsed >= user.measurementsLimit;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 glass-panel md:border-r border-b md:border-b-0 flex flex-col shrink-0 sticky top-0 z-40 md:h-screen">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <Hexagon className="w-6 h-6 fill-primary/20" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight text-foreground">RoofM8</h1>
            <p className="text-xs text-muted-foreground font-medium">ServiceM8 Integration</p>
          </div>
        </div>

        <nav className="flex-1 px-4 pb-6 flex md:flex-col gap-2 overflow-x-auto md:overflow-visible">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} className="flex-shrink-0">
                <Button
                  variant={isActive ? "secondary" : "ghost"}
                  className={`w-full justify-start gap-3 h-11 ${
                    isActive ? "font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 hidden md:block">
          <div className="p-4 rounded-xl bg-secondary/50 border border-border/50 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-background flex items-center justify-center border shadow-sm shrink-0">
                <User className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-semibold truncate">{user?.username}</p>
                <p className="text-xs text-muted-foreground truncate">{measurementsRemaining}/{user?.measurementsLimit} measurements left</p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full justify-start gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 h-8"
              onClick={() => logoutMutation.mutate()}
            >
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 glass-panel flex items-center px-6 sticky top-0 z-30 justify-between">
          <h2 className="text-lg font-semibold text-foreground hidden md:block">
            {navItems.find(n => n.href === location)?.label || "Overview"}
          </h2>
          <div className="flex items-center gap-4 ml-auto">
            <Button variant="outline" size="sm" className="hidden sm:flex">
              Sync Data
            </Button>
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary md:hidden">
              <User className="w-4 h-4" />
            </div>
          </div>
        </header>
        
        <div className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto w-full">
            {isOutOfMeasurements && (
              <Alert variant="destructive" className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Measurement Limit Reached</AlertTitle>
                <AlertDescription>
                  You have used all {user?.measurementsLimit} of your allowed measurements. Please upgrade your subscription to continue.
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
