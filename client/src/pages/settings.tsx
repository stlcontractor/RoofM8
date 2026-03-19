import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import {
  ShieldCheck, DollarSign, Users, RefreshCw, Loader2,
  Plus, Trash2, Save, UserPlus, KeyRound,
} from "lucide-react";
import { MATERIAL_KEYS, MATERIAL_LABELS, MATERIAL_UNITS, TIER_LABELS, TIER_DESCRIPTIONS } from "@shared/schema";
import type { PricingTier, MaterialKey } from "@shared/schema";
import type { User } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

const TIERS: PricingTier[] = ["good", "better", "best"];

const TIER_COLORS: Record<PricingTier, string> = {
  good: "bg-green-100 text-green-800 border-green-300",
  better: "bg-blue-100 text-blue-800 border-blue-300",
  best: "bg-purple-100 text-purple-800 border-purple-300",
};

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = user && (user as User & { isAdmin?: number }).isAdmin === 1;

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your RoofM8 configuration.</p>
        </div>

        <Tabs defaultValue="integration">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="integration" className="gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Integration
            </TabsTrigger>
            <TabsTrigger value="prices" className="gap-1.5">
              <DollarSign className="w-4 h-4" /> Material Prices
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="users" className="gap-1.5">
                <Users className="w-4 h-4" /> Users
              </TabsTrigger>
            )}
          </TabsList>

          {/* Integration tab */}
          <TabsContent value="integration" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-primary" />
                  ServiceM8 Integration
                </CardTitle>
                <CardDescription>
                  Your addon manifest is live. Use the URL below to register in the ServiceM8 developer portal.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Manifest URL</Label>
                  <div className="flex gap-2">
                    <Input
                      value={`${window.location.origin}/manifest.json`}
                      readOnly
                      className="bg-muted/50 font-mono text-xs"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/manifest.json`)}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Event Callback URL</Label>
                  <Input
                    value={`${window.location.origin}/api/sm8/event`}
                    readOnly
                    className="bg-muted/50 font-mono text-xs"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-primary" />
                  Google Solar API
                </CardTitle>
                <CardDescription>
                  Set via the <code className="text-xs bg-muted px-1 rounded">GOOGLE_API_KEY</code> environment secret.
                  The API key is never exposed in the frontend.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                  API key is configured via Replit Secrets. Contact your administrator to update it.
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Material prices tab */}
          <TabsContent value="prices" className="mt-4">
            <PricesTab isAdmin={!!isAdmin} />
          </TabsContent>

          {/* Users tab (admin only) */}
          {isAdmin && (
            <TabsContent value="users" className="mt-4">
              <UsersTab />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </Layout>
  );
}

// ── Prices Tab ───────────────────────────────────────────────────────────────
function PricesTab({ isAdmin }: { isAdmin: boolean }) {
  const { toast } = useToast();
  const [editMode, setEditMode] = useState(false);
  const [localPrices, setLocalPrices] = useState<Record<string, Record<string, number>>>({});

  const { data, isLoading } = useQuery<{
    prices: Record<PricingTier, Record<MaterialKey, number>>;
    lastUpdated: string | null;
  }>({
    queryKey: ["/api/prices"],
  });

  const saveMutation = useMutation({
    mutationFn: async (prices: typeof localPrices) => {
      const r = await fetch("/api/prices", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prices),
      });
      if (!r.ok) throw new Error("Failed to save");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prices"] });
      setEditMode(false);
      toast({ title: "Prices saved" });
    },
    onError: () => toast({ title: "Failed to save prices", variant: "destructive" }),
  });

  const refreshMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/admin/prices/refresh", { method: "POST" });
      if (!r.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prices"] });
      toast({ title: "Prices refreshed with quarterly adjustment" });
    },
    onError: () => toast({ title: "Refresh failed", variant: "destructive" }),
  });

  function startEdit() {
    setLocalPrices(data?.prices ? JSON.parse(JSON.stringify(data.prices)) : {});
    setEditMode(true);
  }

  function updatePrice(tier: PricingTier, mat: MaterialKey, val: string) {
    const num = parseFloat(val);
    if (isNaN(num)) return;
    setLocalPrices((prev) => ({
      ...prev,
      [tier]: { ...(prev[tier] ?? {}), [mat]: num },
    }));
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const prices = data?.prices;
  const lastUpdated = data?.lastUpdated ? new Date(data.lastUpdated) : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-primary" />
                Good / Better / Best Prices
              </CardTitle>
              <CardDescription className="mt-1">
                {lastUpdated
                  ? `Last updated: ${lastUpdated.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })} · Auto-refresh quarterly`
                  : "Prices auto-refresh quarterly with a 3% inflation adjustment."}
              </CardDescription>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                {!editMode ? (
                  <>
                    <Button variant="outline" size="sm" onClick={startEdit}>
                      Edit Prices
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => refreshMutation.mutate()}
                      disabled={refreshMutation.isPending}
                    >
                      {refreshMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3 mr-1" />}
                      Refresh
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" size="sm" onClick={() => setEditMode(false)}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveMutation.mutate(localPrices)}
                      disabled={saveMutation.isPending}
                    >
                      {saveMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                      Save
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Price table */}
      <div className="grid gap-4">
        {TIERS.map((tier) => (
          <Card key={tier}>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Badge className={`text-xs border ${TIER_COLORS[tier]}`}>{TIER_LABELS[tier]}</Badge>
                <span className="text-xs text-muted-foreground">{TIER_DESCRIPTIONS[tier]}</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="divide-y">
                {MATERIAL_KEYS.map((mat) => {
                  const currentVal = editMode
                    ? localPrices[tier]?.[mat] ?? prices?.[tier]?.[mat] ?? 0
                    : prices?.[tier]?.[mat] ?? 0;
                  return (
                    <div key={mat} className="flex items-center justify-between py-2">
                      <div>
                        <p className="text-sm font-medium">{MATERIAL_LABELS[mat]}</p>
                        <p className="text-xs text-muted-foreground">{MATERIAL_UNITS[mat]}</p>
                      </div>
                      {editMode && isAdmin ? (
                        <div className="flex items-center gap-1">
                          <span className="text-sm text-muted-foreground">$</span>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={currentVal}
                            onChange={(e) => updatePrice(tier, mat, e.target.value)}
                            className="w-24 h-8 text-sm text-right"
                            data-testid={`input-price-${tier}-${mat}`}
                          />
                        </div>
                      ) : (
                        <span className="text-sm font-semibold tabular-nums">
                          ${currentVal.toFixed(2)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ── Users Tab ────────────────────────────────────────────────────────────────
function UsersTab() {
  const { toast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newLimit, setNewLimit] = useState("10");
  const [newIsAdmin, setNewIsAdmin] = useState(false);

  type SafeUser = Omit<User, "password"> & { isAdmin?: number };

  const { data: users = [], isLoading } = useQuery<SafeUser[]>({
    queryKey: ["/api/admin/users"],
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          measurementsLimit: parseInt(newLimit) || 10,
          isAdmin: newIsAdmin ? 1 : 0,
        }),
      });
      if (!r.ok) {
        const j = await r.json();
        throw new Error(j.message ?? "Failed");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowAddForm(false);
      setNewEmail(""); setNewPassword(""); setNewLimit("10"); setNewIsAdmin(false);
      toast({ title: "User created" });
    },
    onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      if (!r.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "User deleted" });
    },
    onError: () => toast({ title: "Failed to delete user", variant: "destructive" }),
  });

  const updateLimitMutation = useMutation({
    mutationFn: async ({ id, limit }: { id: number; limit: number }) => {
      const r = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ measurementsLimit: limit }),
      });
      if (!r.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Limit updated" });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                Team Members
              </CardTitle>
              <CardDescription>Manage who can access RoofM8 and their measurement limits.</CardDescription>
            </div>
            <Button size="sm" onClick={() => setShowAddForm(!showAddForm)} data-testid="button-add-user">
              <UserPlus className="w-4 h-4 mr-1" />
              Add User
            </Button>
          </div>
        </CardHeader>

        {showAddForm && (
          <CardContent className="border-t pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="staff@company.com"
                  data-testid="input-new-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Password</Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  data-testid="input-new-password"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Monthly limit</Label>
                <Input
                  type="number"
                  value={newLimit}
                  onChange={(e) => setNewLimit(e.target.value)}
                  min="1"
                  data-testid="input-new-limit"
                />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isAdmin"
                  checked={newIsAdmin}
                  onChange={(e) => setNewIsAdmin(e.target.checked)}
                  data-testid="checkbox-admin"
                />
                <Label htmlFor="isAdmin" className="cursor-pointer">Admin access</Label>
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setShowAddForm(false)}>Cancel</Button>
                <Button
                  size="sm"
                  onClick={() => addMutation.mutate()}
                  disabled={addMutation.isPending || !newEmail || !newPassword}
                  data-testid="button-create-user"
                >
                  {addMutation.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />}
                  Create
                </Button>
              </div>
            </div>
          </CardContent>
        )}

        <CardContent className={showAddForm ? "border-t" : ""}>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="divide-y">
              {users.map((u) => (
                <UserRow
                  key={u.id}
                  user={u}
                  onDelete={() => {
                    if (confirm(`Delete ${u.email}? This cannot be undone.`)) deleteMutation.mutate(u.id);
                  }}
                  onUpdateLimit={(limit) => updateLimitMutation.mutate({ id: u.id, limit })}
                />
              ))}
              {users.length === 0 && (
                <p className="text-sm text-muted-foreground py-4 text-center">No users found.</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function UserRow({
  user,
  onDelete,
  onUpdateLimit,
}: {
  user: Omit<User, "password"> & { isAdmin?: number };
  onDelete: () => void;
  onUpdateLimit: (limit: number) => void;
}) {
  const [editLimit, setEditLimit] = useState(false);
  const [limitVal, setLimitVal] = useState(String(user.measurementsLimit ?? 10));

  return (
    <div className="flex items-center justify-between py-3 gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate">{user.email}</p>
          {user.isAdmin === 1 && (
            <Badge variant="secondary" className="text-[10px] py-0 px-1.5">Admin</Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {user.measurementsUsed ?? 0} / {user.measurementsLimit ?? 10} measurements
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {editLimit ? (
          <div className="flex items-center gap-1">
            <Input
              type="number"
              value={limitVal}
              onChange={(e) => setLimitVal(e.target.value)}
              className="w-16 h-7 text-xs"
              min="1"
            />
            <Button
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => {
                onUpdateLimit(parseInt(limitVal) || 10);
                setEditLimit(false);
              }}
            >
              <Save className="w-3 h-3" />
            </Button>
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setEditLimit(false)}>
              ✕
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => setEditLimit(true)}
            data-testid={`button-edit-limit-${user.id}`}
          >
            Edit limit
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
          onClick={onDelete}
          data-testid={`button-delete-user-${user.id}`}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
