import { useState, useMemo } from "react";
import { format, isAfter, isBefore, startOfDay, endOfDay } from "date-fns";
import { Building2, MapPin, Search, ArrowUpDown, CalendarIcon, X, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useMeasurements } from "@/hooks/use-measurements";
import { Skeleton } from "@/components/ui/skeleton";

type SortOrder = "newest" | "oldest";

interface MeasurementListProps {
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function MeasurementList({ selectedId, onSelect }: MeasurementListProps) {
  const { data: measurements, isLoading, error } = useMeasurements();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);

  const filteredMeasurements = useMemo(() => {
    if (!measurements) return [];

    let filtered = [...measurements];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((m) =>
        m.address.toLowerCase().includes(query)
      );
    }

    if (dateFrom) {
      const fromStart = startOfDay(dateFrom);
      filtered = filtered.filter((m) =>
        m.createdAt && !isBefore(new Date(m.createdAt), fromStart)
      );
    }

    if (dateTo) {
      const toEnd = endOfDay(dateTo);
      filtered = filtered.filter((m) =>
        m.createdAt && !isAfter(new Date(m.createdAt), toEnd)
      );
    }

    filtered.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return sortOrder === "newest" ? dateB - dateA : dateA - dateB;
    });

    return filtered;
  }, [measurements, searchQuery, sortOrder, dateFrom, dateTo]);

  const hasActiveFilters = searchQuery.trim() || dateFrom || dateTo;

  const clearFilters = () => {
    setSearchQuery("");
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  const getFaceCount = (m: any): number => {
    if (Array.isArray(m.pitchData)) return m.pitchData.length;
    return 0;
  };

  if (error) {
    return (
      <Card className="border-destructive/20 bg-destructive/5">
        <CardContent className="p-6 text-sm text-destructive font-medium">
          Failed to load recent measurements.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-soft border-border/50 flex flex-col h-full">
      <CardHeader className="pb-2 border-b border-border/40 py-3 space-y-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Recent Jobs</CardTitle>
          <div className="flex items-center gap-1.5">
            {measurements && measurements.length > 0 && (
              <Badge variant="secondary" className="text-[10px] font-medium" data-testid="badge-total-count">
                {hasActiveFilters ? `${filteredMeasurements.length}/${measurements.length}` : measurements.length}
              </Badge>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs"
            data-testid="input-search-address"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2"
              data-testid="button-clear-search"
            >
              <X className="w-3 h-3 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortOrder(sortOrder === "newest" ? "oldest" : "newest")}
            className="h-7 text-[10px] gap-1 px-2"
            data-testid="button-sort-order"
          >
            <ArrowUpDown className="w-3 h-3" />
            {sortOrder === "newest" ? "Newest" : "Oldest"}
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={`h-7 text-[10px] gap-1 px-2 ${dateFrom ? "border-primary text-primary" : ""}`}
                data-testid="button-date-from"
              >
                <CalendarIcon className="w-3 h-3" />
                {dateFrom ? format(dateFrom, "MMM d") : "From"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dateFrom}
                onSelect={setDateFrom}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={`h-7 text-[10px] gap-1 px-2 ${dateTo ? "border-primary text-primary" : ""}`}
                data-testid="button-date-to"
              >
                <CalendarIcon className="w-3 h-3" />
                {dateTo ? format(dateTo, "MMM d") : "To"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dateTo}
                onSelect={setDateTo}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-7 text-[10px] px-2 text-muted-foreground hover:text-foreground"
              data-testid="button-clear-filters"
            >
              <X className="w-3 h-3" />
              Clear
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-hidden">
        <div className="flex flex-col h-full overflow-y-auto">
          {isLoading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))}
            </div>
          ) : measurements?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground flex flex-col items-center justify-center h-full gap-2">
              <Building2 className="w-8 h-8 text-muted-foreground/20" />
              <p className="text-sm">No measurements yet</p>
              <p className="text-xs text-muted-foreground/70">Create your first measurement above</p>
            </div>
          ) : filteredMeasurements.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground flex flex-col items-center justify-center h-full gap-2" data-testid="text-no-results">
              <Search className="w-8 h-8 text-muted-foreground/20" />
              <p className="text-sm">No matching measurements</p>
              <p className="text-xs text-muted-foreground/70">Try adjusting your search or filters</p>
              <Button
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="mt-2 text-xs"
                data-testid="button-clear-filters-empty"
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {filteredMeasurements.map((m) => {
                const faceCount = getFaceCount(m);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelect(m.id)}
                    data-testid={`card-measurement-${m.id}`}
                    className={`w-full text-left p-3.5 cursor-pointer transition-all duration-150 hover:bg-primary/3 group ${
                      selectedId === m.id
                        ? "bg-primary/5 border-l-[3px] border-l-primary"
                        : "border-l-[3px] border-l-transparent"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1.5">
                      <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground px-1.5 py-0">
                        {m.jobId || `JOB-${m.id.toString().padStart(4, '0')}`}
                      </Badge>
                      {m.createdAt && (
                        <span className="text-[10px] text-muted-foreground" data-testid={`text-date-${m.id}`}>
                          {format(new Date(m.createdAt), "MMM d, yyyy")}
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <h4 className="font-medium text-xs leading-tight text-foreground group-hover:text-primary transition-colors line-clamp-2" data-testid={`text-address-${m.id}`}>
                        {m.address}
                      </h4>
                    </div>

                    <div className="mt-2 flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums" data-testid={`text-sqft-${m.id}`}>
                        {m.totalSqFt.toLocaleString()} <span className="text-muted-foreground font-normal text-[10px]">sq ft</span>
                      </span>
                      {faceCount > 0 && (
                        <span className="flex items-center gap-1 text-muted-foreground" data-testid={`text-faces-${m.id}`}>
                          <Layers className="w-3 h-3" />
                          <span className="text-[10px]">{faceCount} faces</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
