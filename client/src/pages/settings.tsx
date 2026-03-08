import { Layout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KeyRound, ShieldCheck } from "lucide-react";

export default function Settings() {
  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Configuration</h1>
          <p className="text-muted-foreground mt-1">Manage your integration settings and API keys.</p>
        </div>

        <Card className="shadow-soft border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              ServiceM8 Integration
            </CardTitle>
            <CardDescription>
              Configure how the add-on communicates with your ServiceM8 account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sm8-token">API Token</Label>
              <Input id="sm8-token" type="password" value="••••••••••••••••••••••••" readOnly className="bg-muted/50 font-mono" />
              <p className="text-xs text-muted-foreground">Generated automatically via OAuth flow.</p>
            </div>
            <Button variant="outline">Refresh Connection</Button>
          </CardContent>
        </Card>

        <Card className="shadow-soft border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" />
              Google Solar API
            </CardTitle>
            <CardDescription>
              Credentials required to fetch property geometry and measurements.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="solar-key">API Key</Label>
              <Input id="solar-key" type="password" placeholder="AIzaSy..." />
            </div>
            <div className="pt-2">
              <Button>Save Credentials</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
