import { useState } from "react";
import { MapPin } from "lucide-react";

interface MapPreviewProps {
  lat: number;
  lng: number;
  apiKey: string;
  className?: string;
}

export function MapPreview({ lat, lng, apiKey, className }: MapPreviewProps) {
  const [error, setError] = useState(false);

  if (error || !apiKey) {
    return null;
  }

  const staticMapUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=18&size=600x200&scale=2&maptype=roadmap&markers=color:red%7C${lat},${lng}&key=${apiKey}`;

  return (
    <div className={className} data-testid="map-preview">
      <div className="flex items-center gap-1.5 mb-1.5">
        <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        <span className="text-xs font-medium text-muted-foreground">Property location</span>
      </div>
      <div className="rounded-lg overflow-hidden border border-border/50">
        <img
          src={staticMapUrl}
          alt="Map showing property location"
          className="w-full h-auto block"
          loading="lazy"
          onError={() => setError(true)}
          data-testid="img-map-preview"
        />
      </div>
    </div>
  );
}
