import { useState, useEffect } from "react";
import { MapPin, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SatelliteMapProps {
  address: string;
  className?: string;
  compact?: boolean;
}

export function SatelliteMap({ address, className, compact = false }: SatelliteMapProps) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/public/google-places-key")
      .then((r) => r.json())
      .then((data: { key: string }) => {
        if (data.key) setApiKey(data.key);
      })
      .catch(() => {});
  }, []);

  if (!apiKey || error) return null;

  const encodedAddress = encodeURIComponent(address);
  const embedUrl = `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${encodedAddress}&maptype=satellite&zoom=19`;

  if (compact) {
    return (
      <div className={className} data-testid="satellite-map">
        <div className={`rounded-xl overflow-hidden border border-border/50 relative ${expanded ? "h-[400px]" : "h-48"} transition-all duration-300`}>
          <iframe
            src={embedUrl}
            className="w-full h-full border-0"
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Satellite view of ${address}`}
            onError={() => setError(true)}
            data-testid="iframe-satellite-map"
          />
          <Button
            variant="secondary"
            size="icon"
            className="absolute top-2 right-2 h-8 w-8 bg-white/90 dark:bg-black/70 shadow-md z-10"
            onClick={() => setExpanded(!expanded)}
            data-testid="button-toggle-map-size"
          >
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Card className={`shadow-soft border-border/50 overflow-hidden ${className}`} data-testid="satellite-map-card">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2 uppercase tracking-wider">
            <MapPin className="w-3.5 h-3.5" />
            Interactive Satellite View
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setExpanded(!expanded)}
            data-testid="button-toggle-map-size"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className={`${expanded ? "h-[500px]" : "h-64"} transition-all duration-300`}>
          <iframe
            src={embedUrl}
            className="w-full h-full border-0"
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Satellite view of ${address}`}
            onError={() => setError(true)}
            data-testid="iframe-satellite-map"
          />
        </div>
      </CardContent>
    </Card>
  );
}
