import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useMeasurements } from "@/hooks/use-measurements";
import { useQuery } from "@tanstack/react-query";
import { User, Mail, Ruler, TrendingUp, Calendar, Shield, Users, Crown, Building2 } from "lucide-react";
import { format } from "date-fns";
import type { Team } from "@shared/schema";

export default function AccountPage() {
  const { user, logoutMutation } = useAuth();
  const { data: measurements } = useMeasurements();
  const { data: team } = useQuery<Team | null>({ queryKey: ["/api/teams/mine"] });

  const totalMeasured = measurements?.length ?? 0;
  const totalSqFt = measurements?.reduce((sum, m) => sum + m.totalSqFt, 0) ?? 0;

  let measurementsUsed = 0;
  let measurementsLimit = 10;
  if (user) {
    if ((user as any).team) {
      measurementsUsed = (user as any).team.measurementsUsed ?? 0;
      measurementsLimit = (user as any).team.measurementsLimit ?? 50;
    } else {
      measurementsUsed = user.measurementsUsed ?? 0;
      measurementsLimit = user.measurementsLimit ?? 10;
    }
  }
  const remaining = measurementsLimit - measurementsUsed;
  const usagePercent = Math.min((measurementsUsed / measurementsLimit) * 100, 100);

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-account-title">Account</h1>
          <p className="text-muted-foreground text-sm mt-1">Your profile and subscription details.</p>
        </div>

        <Card className="border-border/50" data-testid="card-profile">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="w-7 h-7 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-lg" data-testid="text-account-email">{user?.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  {(user as any)?.isAdmin === 1 && (
                    <Badge variant="default" className="text-[10px] gap-1">
                      <Shield className="w-3 h-3" /> Admin
                    </Badge>
                  )}
                  {team && (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <Building2 className="w-3 h-3" /> {team.name}
                    </Badge>
                  )}
                  {(user as any)?.teamRole === "owner" && (
                    <Badge variant="outline" className="text-[10px] gap-1">
                      <Crown className="w-3 h-3" /> Owner
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            {user?.createdAt && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground pt-2 border-t border-border/40">
                <Calendar className="w-4 h-4" />
                Member since {format(new Date(user.createdAt), "MMMM yyyy")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50" data-testid="card-subscription">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Subscription & Usage
            </CardTitle>
            <CardDescription>Your measurement allowance and usage stats.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Measurements Used</span>
                <span className="font-semibold tabular-nums" data-testid="text-usage-count">
                  {measurementsUsed} / {measurementsLimit}
                </span>
              </div>
              <div className="h-3 bg-secondary rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    usagePercent >= 100 ? "bg-destructive" : usagePercent >= 80 ? "bg-orange-500" : "bg-primary"
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {remaining <= 0 ? "You've reached your measurement limit." : `${remaining} measurements remaining.`}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-lg p-4 text-center" data-testid="stat-total-roofs">
                <Ruler className="w-5 h-5 mx-auto mb-2 text-primary" />
                <p className="text-2xl font-bold tabular-nums">{totalMeasured}</p>
                <p className="text-xs text-muted-foreground mt-1">Roofs Measured</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-center" data-testid="stat-total-sqft">
                <TrendingUp className="w-5 h-5 mx-auto mb-2 text-primary" />
                <p className="text-2xl font-bold tabular-nums">{totalSqFt.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground mt-1">Total Sq Ft</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-center" data-testid="stat-remaining">
                <Users className="w-5 h-5 mx-auto mb-2 text-primary" />
                <p className="text-2xl font-bold tabular-nums">{remaining}</p>
                <p className="text-xs text-muted-foreground mt-1">Remaining</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            variant="outline"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
            onClick={() => logoutMutation.mutate()}
            data-testid="button-logout-account"
          >
            Sign Out
          </Button>
        </div>
      </div>
    </Layout>
  );
}
