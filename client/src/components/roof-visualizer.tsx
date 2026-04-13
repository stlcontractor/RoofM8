import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, EyeOff, Maximize2, Minimize2, RotateCcw, Loader2 } from "lucide-react";
import type { CertainTeedColor } from "@shared/schema";

interface RoofVisualizerProps {
  address: string;
  selectedColor: CertainTeedColor | null;
  productName?: string;
}

export function RoofVisualizer({ address, selectedColor, productName }: RoofVisualizerProps) {
  const [browserKey, setBrowserKey] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [overlayOpacity, setOverlayOpacity] = useState(0.45);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [staticMapUrl, setStaticMapUrl] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    fetch("/api/public/google-places-key")
      .then((r) => r.json())
      .then((data: { key: string }) => {
        if (data.key) setBrowserKey(data.key);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!browserKey || !address) return;
    const url = `https://maps.googleapis.com/maps/api/staticmap?center=${encodeURIComponent(address)}&zoom=20&size=800x600&maptype=satellite&key=${browserKey}`;
    setStaticMapUrl(url);
    setImageLoaded(false);
  }, [browserKey, address]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    ctx.drawImage(img, 0, 0);

    if (showOverlay && selectedColor) {
      ctx.save();

      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      const roofWidth = width * 0.55;
      const roofHeight = height * 0.45;

      ctx.beginPath();
      ctx.ellipse(centerX, centerY, roofWidth / 2, roofHeight / 2, 0, 0, Math.PI * 2);
      ctx.closePath();

      const hex = selectedColor.hex;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${overlayOpacity})`;
      ctx.fill();

      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${overlayOpacity * 0.3})`;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();
    }
  }, [imageLoaded, showOverlay, selectedColor, overlayOpacity]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const handleImageLoad = () => {
    setImageLoaded(true);
  };

  if (!browserKey || !address) {
    return null;
  }

  if (!selectedColor) {
    return null;
  }

  return (
    <Card className="shadow-soft border-border/60" data-testid="card-roof-visualizer">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Eye className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle data-testid="text-visualizer-title">Roof Color Preview</CardTitle>
              <CardDescription>
                {productName && selectedColor
                  ? `${productName} — ${selectedColor.name}`
                  : "Select a color to preview"
                }
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {selectedColor && (
              <div
                className="w-6 h-6 rounded-full border-2 border-border shadow-sm"
                style={{ backgroundColor: selectedColor.hex }}
              />
            )}
            <Badge variant="secondary" className="text-xs">Before & After</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={showOverlay ? "default" : "outline"}
            size="sm"
            onClick={() => setShowOverlay(!showOverlay)}
            className="gap-1.5"
            data-testid="button-toggle-overlay"
          >
            {showOverlay ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showOverlay ? "Hide Overlay" : "Show Overlay"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="gap-1.5"
            data-testid="button-toggle-expand"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {expanded ? "Compact" : "Expand"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setOverlayOpacity(0.45);
              setShowOverlay(true);
            }}
            className="gap-1.5"
            data-testid="button-reset-visualizer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </Button>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-muted-foreground">Opacity</span>
            <input
              type="range"
              min="0.1"
              max="0.8"
              step="0.05"
              value={overlayOpacity}
              onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
              className="w-24 h-1.5 accent-primary"
              data-testid="slider-opacity"
            />
            <span className="text-xs text-muted-foreground tabular-nums w-8">{Math.round(overlayOpacity * 100)}%</span>
          </div>
        </div>

        <div className={`relative rounded-xl overflow-hidden border border-border bg-secondary/20 ${expanded ? "aspect-[4/3]" : "aspect-video"}`}>
          {!imageLoaded && staticMapUrl && (
            <div className="absolute inset-0 flex items-center justify-center bg-secondary/50 z-10">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          )}

          <img
            ref={imgRef}
            src={staticMapUrl}
            alt="Satellite view"
            className="hidden"
            crossOrigin="anonymous"
            onLoad={handleImageLoad}
          />

          <canvas
            ref={canvasRef}
            className="w-full h-full object-cover"
            data-testid="canvas-roof-preview"
          />

          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
            <Badge variant="secondary" className="bg-black/60 text-white border-0 text-xs backdrop-blur-sm">
              {showOverlay ? "After" : "Before"} — Satellite View
            </Badge>
            {selectedColor && showOverlay && (
              <Badge className="bg-black/60 text-white border-0 text-xs backdrop-blur-sm flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: selectedColor.hex }} />
                {selectedColor.name}
              </Badge>
            )}
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground text-center">
          Color overlay is an approximation. Actual shingle appearance varies with lighting, angle, and texture.
        </p>
      </CardContent>
    </Card>
  );
}
