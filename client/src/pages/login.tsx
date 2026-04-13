import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Hexagon, AlertCircle, Satellite, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { api } from "@shared/routes";
import { queryClient } from "@/lib/queryClient";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    document.title = "Sign In — Skywalk";
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(api.auth.login.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        setError("Invalid email or password");
        setIsLoading(false);
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      navigate("/");
    } catch (err) {
      setError("Login failed. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in">
        <Card className="shadow-elevated border-border/50 overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-primary via-primary/80 to-primary/50" />
          <CardHeader className="space-y-4 pt-8 pb-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-sm">
                <Hexagon className="w-7 h-7 fill-primary/20" />
              </div>
              <div>
                <h1 className="font-bold text-2xl tracking-tight">Skywalk</h1>
                <p className="text-xs text-muted-foreground">Satellite Roof Measurement</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pb-8">
            <form onSubmit={handleLogin} className="space-y-5">
              {error && (
                <Alert variant="destructive" className="animate-fade-in">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <label htmlFor="login-email" className="text-sm font-medium text-foreground">Email</label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  className="h-11"
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="login-password" className="text-sm font-medium text-foreground">Password</label>
                <Input
                  id="login-password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className="h-11"
                  data-testid="input-password"
                />
              </div>

              <Button
                type="submit"
                className="w-full h-11 text-base font-semibold transition-all duration-200"
                disabled={isLoading || !email || !password}
                data-testid="button-signin"
              >
                {isLoading ? "Signing in..." : "Sign In"}
              </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-border/50">
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col items-center text-center gap-1.5 p-2">
                  <Satellite className="w-4 h-4 text-primary" />
                  <span className="text-[10px] text-muted-foreground leading-tight">Satellite Measurements</span>
                </div>
                <div className="flex flex-col items-center text-center gap-1.5 p-2">
                  <Zap className="w-4 h-4 text-primary" />
                  <span className="text-[10px] text-muted-foreground leading-tight">Instant Results</span>
                </div>
                <div className="flex flex-col items-center text-center gap-1.5 p-2">
                  <Shield className="w-4 h-4 text-primary" />
                  <span className="text-[10px] text-muted-foreground leading-tight">ServiceM8 Integrated</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
