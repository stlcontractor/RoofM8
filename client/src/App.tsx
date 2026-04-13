import { useEffect, lazy, Suspense } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import MeasurementsPage from "@/pages/measurements";
import ReportsPage from "@/pages/reports";
import AccountPage from "@/pages/account";
import Settings from "@/pages/settings";
import LoginPage from "@/pages/login";
import EmbedPage from "@/pages/embed";
import PrivacyPolicy from "@/pages/privacy";
import TermsOfService from "@/pages/terms";
import Website from "@/pages/website";
import { useAuth } from "@/hooks/use-auth";

const RoofPublic = lazy(() => import("@/pages/roof-public"));
const RoofSuccess = lazy(() => import("@/pages/roof-success"));
const SharedReport = lazy(() => import("@/pages/shared-report"));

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

const Loading = () => <div className="min-h-screen flex items-center justify-center">Loading...</div>;

function Router() {
  const [location] = useLocation();
  const { user, isLoading } = useAuth();

  if (location === "/" && isLoading) {
    return <Loading />;
  }

  if (location === "/" && !user) {
    return <Website />;
  }

  if (location === "/login") {
    return <LoginPage />;
  }

  if (location === "/privacy") {
    return <PrivacyPolicy />;
  }

  if (location === "/terms") {
    return <TermsOfService />;
  }

  if (location === "/roof") {
    return <Suspense fallback={<Loading />}><RoofPublic /></Suspense>;
  }

  if (location.startsWith("/roof/success")) {
    return <Suspense fallback={<Loading />}><RoofSuccess /></Suspense>;
  }

  if (location.startsWith("/report/")) {
    return <Suspense fallback={<Loading />}><SharedReport /></Suspense>;
  }

  if (location === "/embed") {
    return <EmbedPage />;
  }

  if (isLoading) {
    return <Loading />;
  }

  if (!user) {
    return <Website />;
  }

  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/measurements" component={MeasurementsPage} />
      <Route path="/reports" component={ReportsPage} />
      <Route path="/account" component={AccountPage} />
      <Route path="/settings" component={Settings} />
      <Route path="/embed" component={EmbedPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeInit />
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
