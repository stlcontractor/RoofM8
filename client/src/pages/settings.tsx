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
  Mail, Crown, UserCheck, Upload, X,
} from "lucide-react";
import type { User, CompanySettings, Team, TeamInvitation } from "@shared/schema";
import { useAuth, type AuthUser } from "@/hooks/use-auth";
import { api } from "@shared/routes";

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = user && (user as AuthUser & { isAdmin?: number }).isAdmin === 1;

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your Skywalk configuration.</p>
        </div>

        <Tabs defaultValue="integration">
          <TabsList className={`grid w-full ${isAdmin ? "grid-cols-4" : "grid-cols-2"}`}>
            <TabsTrigger value="integration" className="gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Integration
            </TabsTrigger>
            <TabsTrigger value="team" className="gap-1.5" data-testid="tab-team">
              <Users className="w-4 h-4" /> Team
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

          <TabsContent value="team" className="mt-4">
            <TeamTab />
          </TabsContent>

          {isAdmin && (
            <TabsContent value="company" className="mt-4">
              <CompanyTab />
            </TabsContent>
          )}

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

function TeamTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const authUser = user as AuthUser | null;

  const { data: team, isLoading: teamLoading } = useQuery<Team | null>({
    queryKey: ["/api/teams/mine"],
  });

  const isOwner = authUser?.teamRole === "owner";

  if (teamLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!team) {
    return <CreateTeamCard />;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            {team.name}
          </CardTitle>
          <CardDescription>
            {isOwner ? "You are the owner of this team." : "You are a member of this team."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg bg-muted/50 px-4 py-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Measurements Used</p>
              <p className="text-2xl font-bold" data-testid="text-team-measurements-used">
                {team.measurementsUsed ?? 0} <span className="text-sm font-normal text-muted-foreground">/ {team.measurementsLimit ?? 50}</span>
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 px-4 py-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Remaining</p>
              <p className="text-2xl font-bold" data-testid="text-team-measurements-remaining">
                {(team.measurementsLimit ?? 50) - (team.measurementsUsed ?? 0)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <TeamMembersCard teamId={team.id} isOwner={isOwner} />

      {isOwner && <TeamInvitationsCard teamId={team.id} />}
    </div>
  );
}

function CreateTeamCard() {
  const { toast } = useToast();
  const [teamName, setTeamName] = useState("");
  const [inviteToken, setInviteToken] = useState("");

  const createMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/teams", { name: teamName });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/mine"] });
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Team created" });
      setTeamName("");
    },
    onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }),
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/teams/accept-invite", { token: inviteToken });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/mine"] });
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Invitation accepted! You are now part of the team." });
      setInviteToken("");
    },
    onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            Create a Team
          </CardTitle>
          <CardDescription>
            Create a company account to share measurements across your team. Measurement limits will apply at the team level.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="teamName">Team Name</Label>
            <Input
              id="teamName"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="ABC Roofing Pty Ltd"
              data-testid="input-team-name"
            />
          </div>
          <div className="flex justify-end">
            <Button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending || !teamName.trim()}
              data-testid="button-create-team"
            >
              {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Create Team
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary" />
            Join a Team
          </CardTitle>
          <CardDescription>
            Have an invitation token? Enter it here to join an existing team.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="inviteToken">Invitation Token</Label>
            <Input
              id="inviteToken"
              value={inviteToken}
              onChange={(e) => setInviteToken(e.target.value)}
              placeholder="Paste your invitation token"
              data-testid="input-invite-token"
            />
          </div>
          <div className="flex justify-end">
            <Button
              onClick={() => acceptMutation.mutate()}
              disabled={acceptMutation.isPending || !inviteToken.trim()}
              data-testid="button-accept-invite"
            >
              {acceptMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserCheck className="w-4 h-4 mr-2" />}
              Join Team
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function TeamMembersCard({ teamId, isOwner }: { teamId: number; isOwner: boolean }) {
  type SafeUser = Omit<User, "password"> & { isAdmin?: number; teamRole?: string | null };
  const { data: members = [], isLoading } = useQuery<SafeUser[]>({
    queryKey: ["/api/teams/members"],
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          Team Members
        </CardTitle>
        <CardDescription>
          {members.length} member{members.length !== 1 ? "s" : ""} on this team.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="divide-y">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-3 gap-3" data-testid={`team-member-${m.id}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{m.email}</p>
                    {m.teamRole === "owner" && (
                      <Badge variant="secondary" className="text-[10px] py-0 px-1.5 gap-0.5">
                        <Crown className="w-2.5 h-2.5" /> Owner
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {m.measurementsUsed ?? 0} measurements created
                  </p>
                </div>
              </div>
            ))}
            {members.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">No members found.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TeamInvitationsCard({ teamId }: { teamId: number }) {
  const { toast } = useToast();
  const [inviteEmail, setInviteEmail] = useState("");

  const { data: invitations = [], isLoading } = useQuery<TeamInvitation[]>({
    queryKey: ["/api/teams/invitations"],
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/teams/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail }),
      });
      if (!r.ok) {
        const j = await r.json();
        throw new Error(j.message ?? "Failed");
      }
      return r.json();
    },
    onSuccess: (data: TeamInvitation) => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/invitations"] });
      toast({ title: `Invitation created for ${inviteEmail}. Share the token with them.` });
      setInviteEmail("");
    },
    onError: (e) => toast({ title: (e as Error).message, variant: "destructive" }),
  });

  const pendingInvitations = invitations.filter(i => i.status === "pending");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          Invite Members
        </CardTitle>
        <CardDescription>
          Invite team members by email. They will need to register an account with the same email and use the invitation token to join.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@company.com"
            data-testid="input-invite-email"
          />
          <Button
            size="sm"
            onClick={() => inviteMutation.mutate()}
            disabled={inviteMutation.isPending || !inviteEmail.trim()}
            data-testid="button-send-invite"
          >
            {inviteMutation.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <UserPlus className="w-4 h-4 mr-1" />}
            Invite
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : pendingInvitations.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pending Invitations</p>
            <div className="divide-y">
              {pendingInvitations.map((inv) => (
                <div key={inv.id} className="py-2 space-y-1" data-testid={`invitation-${inv.id}`}>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{inv.email}</p>
                    <Badge variant="outline" className="text-[10px]">Pending</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Input
                      value={inv.token}
                      readOnly
                      className="bg-muted/50 font-mono text-[10px] h-7"
                      data-testid={`input-token-${inv.id}`}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs shrink-0"
                      onClick={() => {
                        navigator.clipboard.writeText(inv.token);
                        toast({ title: "Token copied to clipboard" });
                      }}
                      data-testid={`button-copy-token-${inv.id}`}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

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
    brandColor: string;
    logoUrl: string;
  }>({
    companyName: "",
    phone: "",
    abn: "",
    licenseNumber: "",
    contactEmail: "",
    brandColor: "",
    logoUrl: "",
  });

  const [initialised, setInitialised] = useState(false);
  if (data && !initialised) {
    setForm({
      companyName: data.companyName ?? "",
      phone: data.phone ?? "",
      abn: data.abn ?? "",
      licenseNumber: data.licenseNumber ?? "",
      contactEmail: data.contactEmail ?? "",
      brandColor: data.brandColor ?? "",
      logoUrl: data.logoUrl ?? "",
    });
    setInitialised(true);
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      toast({ title: "Logo must be under 500 KB", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm((f) => ({ ...f, logoUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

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

        <div className="col-span-2 space-y-1.5">
          <Label>Company Logo</Label>
          <div className="flex items-center gap-4">
            {form.logoUrl ? (
              <div className="relative">
                <img
                  src={form.logoUrl}
                  alt="Company logo"
                  className="h-16 w-16 object-contain rounded border bg-white"
                  data-testid="img-company-logo"
                />
                <button
                  type="button"
                  className="absolute -top-2 -right-2 rounded-full bg-destructive text-destructive-foreground w-5 h-5 flex items-center justify-center text-xs"
                  onClick={() => setForm((f) => ({ ...f, logoUrl: "" }))}
                  data-testid="button-remove-logo"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <label
                className="flex flex-col items-center justify-center h-16 w-16 rounded border-2 border-dashed border-muted-foreground/30 cursor-pointer hover:border-primary/50 transition-colors"
                data-testid="label-upload-logo"
              >
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground mt-0.5">Upload</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleLogoUpload}
                  data-testid="input-logo-file"
                />
              </label>
            )}
            <p className="text-xs text-muted-foreground">PNG, JPG or WebP. Max 500 KB.<br />Appears in PDF header instead of Skywalk logo.</p>
          </div>
        </div>

        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="brandColor">Brand Color</Label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              id="brandColor"
              value={form.brandColor || "#1e40af"}
              onChange={(e) => setForm((f) => ({ ...f, brandColor: e.target.value }))}
              className="h-9 w-12 rounded border cursor-pointer"
              data-testid="input-brand-color"
            />
            <Input
              value={form.brandColor}
              onChange={(e) => setForm((f) => ({ ...f, brandColor: e.target.value }))}
              placeholder="#1e40af (default blue)"
              className="max-w-[180px] font-mono text-sm"
              data-testid="input-brand-color-hex"
            />
            {form.brandColor && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setForm((f) => ({ ...f, brandColor: "" }))}
                data-testid="button-reset-color"
              >
                Reset to default
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Used for the PDF header gradient and accent colors.</p>
        </div>

        <div className="rounded-lg bg-muted/40 border border-border/40 px-4 py-3 text-sm text-muted-foreground">
          <strong className="text-foreground">PDF preview:</strong> Your logo and brand color appear in the header of every quote PDF. Company name, phone, ABN, licence and email are shown in the top-right.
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
