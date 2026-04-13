import { useState, useEffect } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useMeasurements } from "@/hooks/use-measurements";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  User, Mail, Ruler, TrendingUp, Calendar, Shield, Users, Crown, Building2,
  Check, Zap, Star, Loader2, CreditCard, ArrowRight, XCircle
} from "lucide-react";
import { format } from "date-fns";
import type { Team, Subscription, SubscriptionPlanId } from "@shared/schema";
import { SUBSCRIPTION_PLANS } from "@shared/schema";

export default function AccountPage() {
  const { user, logoutMutation } = useAuth();
  const { data: measurements } = useMeasurements();
  const { toast } = useToast();

  const { data: subData, isLoading: subLoading } = useQuery<{
    subscription: Subscription | null;
    plans: typeof SUBSCRIPTION_PLANS;
  }>({ queryKey: ["/api/subscription"] });

  const subscription = subData?.subscription;

  const subscribeMutation = useMutation({
    mutationFn: async (planId: string) => {
      const res = await apiRequest("POST", "/api/subscription/checkout", { planId });
      return res.json();
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) window.location.href = data.url;
    },
    onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }),
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/subscription/cancel", {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscription"] });
      toast({ title: "Subscription will cancel at end of billing period" });
    },
    onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }),
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("subscription") === "success") {
      toast({ title: "Subscription activated!", description: "Your plan is now active." });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription"] });
      window.history.replaceState({}, "", "/account");
    }
  }, []);

  const { data: team } = useQuery<Team | null>({ queryKey: ["/api/teams/mine"] });

  const totalMeasured = measurements?.length ?? 0;
  const totalSqFt = measurements?.reduce((sum, m) => sum + m.totalSqFt, 0) ?? 0;

  let reportsUsed = subscription?.reportsUsed ?? 0;
  let reportsLimit = subscription?.reportsLimit ?? 0;

  if (!subscription) {
    if (user) {
      if ((user as any).team) {
        reportsUsed = (user as any).team.measurementsUsed ?? 0;
        reportsLimit = (user as any).team.measurementsLimit ?? 50;
      } else {
        reportsUsed = user.measurementsUsed ?? 0;
        reportsLimit = user.measurementsLimit ?? 10;
      }
    }
  }

  const remaining = reportsLimit - reportsUsed;
  const usagePercent = reportsLimit > 0 ? Math.min((reportsUsed / reportsLimit) * 100, 100) : 0;

  const planTierIcons: Record<string, typeof Star> = {
    starter: Zap,
    professional: Star,
    business: Crown,
    enterprise: Shield,
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-account-title">Account</h1>
          <p className="text-muted-foreground text-sm mt-1">Your profile, subscription, and usage details.</p>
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
                  {subscription && (
                    <Badge variant="secondary" className="text-[10px] gap-1 capitalize">
                      <CreditCard className="w-3 h-3" /> {SUBSCRIPTION_PLANS[subscription.planId as SubscriptionPlanId]?.name || subscription.planId}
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

        {subscription && (
          <Card className="border-border/50" data-testid="card-current-plan">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                Current Plan
              </CardTitle>
              <CardDescription>Your active subscription details and usage.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between p-4 bg-primary/5 rounded-xl border border-primary/20">
                <div>
                  <h3 className="text-lg font-bold capitalize" data-testid="text-plan-name">
                    {SUBSCRIPTION_PLANS[subscription.planId as SubscriptionPlanId]?.name || subscription.planId} Plan
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    ${SUBSCRIPTION_PLANS[subscription.planId as SubscriptionPlanId]?.priceMonthly}/month
                    {subscription.cancelAtPeriodEnd === 1 && (
                      <span className="text-destructive ml-2">(Cancels at period end)</span>
                    )}
                  </p>
                </div>
                <Badge variant={subscription.status === "active" ? "default" : "destructive"} data-testid="badge-plan-status">
                  {subscription.status}
                </Badge>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Reports Used This Period</span>
                  <span className="font-semibold tabular-nums" data-testid="text-reports-usage">
                    {reportsUsed} / {reportsLimit}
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
                  {remaining <= 0 ? "You've used all reports this period." : `${remaining} reports remaining this billing period.`}
                </p>
              </div>

              {subscription.currentPeriodEnd && (
                <p className="text-xs text-muted-foreground">
                  Current period ends: {format(new Date(subscription.currentPeriodEnd), "MMMM d, yyyy")}
                </p>
              )}

              {subscription.cancelAtPeriodEnd !== 1 && (
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 border-destructive/30"
                    onClick={() => cancelMutation.mutate()}
                    disabled={cancelMutation.isPending}
                    data-testid="button-cancel-subscription"
                  >
                    {cancelMutation.isPending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5 mr-1.5" />}
                    Cancel Subscription
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className="border-border/50" data-testid="card-pricing">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-primary" />
              {subscription ? "Upgrade Plan" : "Choose a Plan"}
            </CardTitle>
            <CardDescription>
              {subscription
                ? "Upgrade to a higher tier for more reports at a lower per-report cost."
                : "Subscribe to start generating roof measurement reports."
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionPlanId[]).map((planId) => {
                const plan = SUBSCRIPTION_PLANS[planId];
                const isCurrentPlan = subscription?.planId === planId;
                const PlanIcon = planTierIcons[planId] || Zap;
                const isPopular = planId === "professional";

                return (
                  <div
                    key={planId}
                    className={`relative flex flex-col p-5 rounded-xl border transition-all ${
                      isCurrentPlan
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : isPopular
                        ? "border-primary/50 bg-primary/[0.02]"
                        : "border-border/50 hover:border-primary/30"
                    }`}
                    data-testid={`card-plan-${planId}`}
                  >
                    {isPopular && !isCurrentPlan && (
                      <Badge className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px]">
                        Most Popular
                      </Badge>
                    )}
                    {isCurrentPlan && (
                      <Badge variant="default" className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px]">
                        Current Plan
                      </Badge>
                    )}

                    <div className="flex items-center gap-2 mb-3 mt-1">
                      <PlanIcon className="w-5 h-5 text-primary" />
                      <h3 className="font-bold text-base">{plan.name}</h3>
                    </div>

                    <div className="mb-3">
                      <span className="text-3xl font-extrabold">${plan.priceMonthly}</span>
                      <span className="text-sm text-muted-foreground">/mo</span>
                    </div>

                    <Badge variant="secondary" className="w-fit mb-4 text-xs">
                      ${plan.pricePerReport.toFixed(2)}/report
                    </Badge>

                    <ul className="space-y-2 mb-5 flex-1">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          {feature}
                        </li>
                      ))}
                    </ul>

                    <Button
                      variant={isCurrentPlan ? "outline" : isPopular ? "default" : "outline"}
                      size="sm"
                      className="w-full gap-1.5"
                      disabled={isCurrentPlan || subscribeMutation.isPending}
                      onClick={() => subscribeMutation.mutate(planId)}
                      data-testid={`button-subscribe-${planId}`}
                    >
                      {subscribeMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isCurrentPlan ? (
                        "Current Plan"
                      ) : subscription ? (
                        <>
                          Upgrade <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Subscribe <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50" data-testid="card-subscription">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Usage Stats
            </CardTitle>
            <CardDescription>Your overall measurement statistics.</CardDescription>
          </CardHeader>
          <CardContent>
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
                <p className="text-xs text-muted-foreground mt-1">Reports Remaining</p>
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
