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
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ShieldCheck, Users, Loader2, Plus, Trash2, Save, UserPlus, KeyRound, Building2,
} from "lucide-react";
import type { User, CompanySettings } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = user && (user as User & { isAdmin?: number }).isAdmin === 1;

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your Skywalk configuration.</p>
        </div>

        <Tabs defaultValue="integration">
          <TabsList className={`grid w-full ${isAdmin ? "grid-cols-3" : "grid-cols-1"}`}>
            <TabsTrigger value="integration" className="gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Integration
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="company" className="gap-1.5">
                <Building2 className="w-4 h-4" /> Company
              </TabsTrigger>
            )}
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
                  Register these URLs in the ServiceM8 developer portal.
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
                      data-testid="input-manifest-url"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/manifest.json`)}
                      data-testid="button-copy-manifest"
                    >
                      Copy
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Event Callback URL</Label>
                  <div className="flex gap-2">
                    <Input
                      value={`${window.location.origin}/api/sm8/event`}
                      readOnly
                      className="bg-muted/50 font-mono text-xs"
                      data-testid="input-callback-url"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/api/sm8/event`)}
                      data-testid="button-copy-callback"
                    >
                      Copy
                    </Button>
                  </div>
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
                  The API key is never exposed to the browser.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                  Configure <code className="text-xs bg-muted px-1 rounded">GOOGLE_API_KEY</code> via Replit Secrets to enable live satellite measurements.
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Company branding tab */}
          {isAdmin && (
            <TabsContent value="company" className="mt-4">
              <CompanyTab />
            </TabsContent>
          )}

          {/* Users tab */}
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

// ── Company Tab ───────────────────────────────────────────────────────────────
function CompanyTab() {
  const { toast } = useToast();

  const { data, isLoading } = useQuery<Partial<CompanySettings>>({
    queryKey: ["/api/settings/company"],
  });

  const [form, setForm] = useState<{
    companyName: string;
    phone: string;
    abn: string;
    licenseNumber: string;
    contactEmail: string;
  }>({
    companyName: "",
    phone: "",
    abn: "",
    licenseNumber: "",
    contactEmail: "",
  });

  const [initialised, setInitialised] = useState(false);
  if (data && !initialised) {
    setForm({
      companyName: data.companyName ?? "",
      phone: data.phone ?? "",
      abn: data.abn ?? "",
      licenseNumber: data.licenseNumber ?? "",
      contactEmail: data.contactEmail ?? "",
    });
    setInitialised(true);
  }

  const saveMutation = useMutation({
    mutationFn: () => apiRequest("PUT", "/api/settings/company", form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/company"] });
      toast({ title: "Company settings saved" });
    },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  if (isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-primary" />
          Company Branding
        </CardTitle>
        <CardDescription>
          This information appears in the header of every PDF quote generated by Skywalk.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="companyName">Company Name</Label>
            <Input
              id="companyName"
              value={form.companyName}
              onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
              placeholder="ABC Roofing Pty Ltd"
              data-testid="input-company-name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="(02) 1234 5678"
              data-testid="input-company-phone"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contactEmail">Email</Label>
            <Input
              id="contactEmail"
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
              placeholder="quotes@yourcompany.com"
              data-testid="input-company-email"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="abn">ABN</Label>
            <Input
              id="abn"
              value={form.abn}
              onChange={(e) => setForm((f) => ({ ...f, abn: e.target.value }))}
              placeholder="12 345 678 901"
              data-testid="input-company-abn"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="licenseNumber">Licence Number</Label>
            <Input
              id="licenseNumber"
              value={form.licenseNumber}
              onChange={(e) => setForm((f) => ({ ...f, licenseNumber: e.target.value }))}
              placeholder="Lic: 123456C"
              data-testid="input-company-license"
            />
          </div>
        </div>

        <div className="rounded-lg bg-muted/40 border border-border/40 px-4 py-3 text-sm text-muted-foreground">
          <strong className="text-foreground">PDF preview:</strong> The company name appears as the heading, with phone, ABN, licence and email shown in the top-right of every quote PDF.
        </div>

        <div className="flex justify-end">
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            data-testid="button-save-company"
          >
            {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Branding
          </Button>
        </div>
      </CardContent>
    </Card>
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
              <CardDescription>Manage who can access Skywalk and their measurement limits.</CardDescription>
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
                <Label>Measurement limit</Label>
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
          {user.measurementsUsed ?? 0} / {user.measurementsLimit ?? 10} measurements used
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
