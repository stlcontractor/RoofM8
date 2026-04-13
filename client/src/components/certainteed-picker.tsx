import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Palette, Shield, ChevronDown, ChevronUp, Check } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CERTAINTEED_PRODUCTS, type CertainTeedColor, type CertainTeedProductLine } from "@shared/schema";

interface CertainTeedPickerProps {
  selectedLine: string | null;
  selectedColor: CertainTeedColor | null;
  onSelect: (line: CertainTeedProductLine, color: CertainTeedColor) => void;
}

export function CertainTeedPicker({ selectedLine, selectedColor, onSelect }: CertainTeedPickerProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [activeLine, setActiveLine] = useState<string>(selectedLine || CERTAINTEED_PRODUCTS[0].id);

  const currentProduct = CERTAINTEED_PRODUCTS.find(p => p.id === activeLine) || CERTAINTEED_PRODUCTS[0];

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="shadow-soft border-border/60" data-testid="card-certainteed-picker">
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-secondary/30 transition-colors rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Palette className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle data-testid="text-certainteed-title">CertainTeed Shingle Selector</CardTitle>
                  <CardDescription>Choose a product line and color to visualize on your roof</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selectedColor && (
                  <div className="flex items-center gap-2">
                    <div
                      className="w-5 h-5 rounded-full border border-border shadow-sm"
                      style={{ backgroundColor: selectedColor.hex }}
                    />
                    <span className="text-xs text-muted-foreground hidden sm:inline">{selectedColor.name}</span>
                  </div>
                )}
                {isOpen ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-4 p-4 bg-secondary/30 rounded-xl border border-border/50">
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-primary" />
                <Select
                  value={activeLine}
                  onValueChange={(val) => setActiveLine(val)}
                >
                  <SelectTrigger className="w-[240px]" data-testid="select-certainteed-line">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CERTAINTEED_PRODUCTS.map((product) => (
                      <SelectItem key={product.id} value={product.id} data-testid={`option-line-${product.id}`}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Badge variant="outline" className="text-xs">
                {currentProduct.warranty}
              </Badge>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{currentProduct.description}</p>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold">Available Colors</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {currentProduct.colors.map((color) => {
                  const isSelected = selectedLine === currentProduct.id && selectedColor?.name === color.name;
                  return (
                    <button
                      key={color.name}
                      onClick={() => onSelect(currentProduct, color)}
                      className={`group relative flex items-center gap-3 p-3 rounded-lg border transition-all duration-200 text-left ${
                        isSelected
                          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                          : "border-border/50 hover:border-primary/40 hover:bg-secondary/30"
                      }`}
                      data-testid={`button-color-${color.name.toLowerCase().replace(/\s+/g, "-")}`}
                    >
                      <div
                        className="w-8 h-8 rounded-lg border border-border/60 shadow-sm shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{color.name}</p>
                        <p className="text-[10px] text-muted-foreground font-mono">{color.hex}</p>
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-primary absolute top-2 right-2" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
