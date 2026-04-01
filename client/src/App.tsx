import { Component, useEffect, lazy, Suspense } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Settings from "@/pages/settings";
import LoginPage from "@/pages/login";
import EmbedPage from "@/pages/embed";
import PrivacyPolicy from "@/pages/privacy";
import { useAuth } from "@/hooks/use-auth";

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("React error boundary:", error, info); }
  render() {
    if (this.state.error) {
      return <div style={{ padding: 40, color: "red", fontFamily: "monospace" }}><h1>App Error</h1><pre>{this.state.error.message}</pre><pre>{this.state.error.stack}</pre></div>;
    }
    return this.props.children;
  }
}

const RoofPublic = lazy(() => import("@/pages/roof-public"));
const RoofSuccess = lazy(() => import("@/pages/roof-success"));

function ThemeInit() {
  useEffect(() => {
    const stored = localStorage.getItem("theme");
    if (stored === "dark" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);
  return null;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  if (!user) {
    navigate("/login");
    return null;
  }

  return <Component />;
}

function Router() {
  const [location] = useLocation();
  const { user, isLoading } = useAuth();

  // Public routes — no auth required
  if (location === "/login") {
    return (
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route component={NotFound} />
      </Switch>
    );
  }

  if (location === "/privacy") {
    return <PrivacyPolicy />;
  }

  if (location === "/roof") {
    return <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}><RoofPublic /></Suspense>;
  }

  if (location.startsWith("/roof/success")) {
    return <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}><RoofSuccess /></Suspense>;
  }

  // ServiceM8 embed — handles its own auth state
  if (location === "/embed") {
    return <EmbedPage />;
  }

  // If user is not loaded yet, show loading
  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  // If not logged in, redirect to login
  if (!user) {
    return <LoginPage />;
  }

  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/settings" component={Settings} />
      <Route path="/embed" component={EmbedPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ThemeInit />
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
