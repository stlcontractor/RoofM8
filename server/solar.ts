import type { RoofGeometry } from "@shared/schema";

interface SolarPotential {
  maxArraySqFt: number;
  maxArrayWatts: number;
  roofSegmentStats: RoofSegmentStat[];
  solarPanels: SolarPanel[];
  panelCapacityWatts: number;
}

interface RoofSegmentStat {
  azimuthDegrees: number;
  declination_degrees: number;
  orientation: string;
  pitchDegrees: number;
  area: {
    squareMeters: number;
  };
  boundingBox?: {
    sw: { latitude: number; longitude: number };
    ne: { latitude: number; longitude: number };
  };
}

interface SolarPanel {
  center: {
    latitude: number;
    longitude: number;
  };
  orientation: string;
  segmentIndex: number;
  yearToDateEnergyDcKwh: number;
}

interface SolarAPIResponse {
  center?: { latitude: number; longitude: number };
  solarPotential: SolarPotential;
  imageryQuality: string;
  imageryDate: {
    year: number;
    month: number;
    day: number;
  };
}

export interface MeasurementData {
  totalSqFt: number;
  pitchData: Array<{ side: string; pitch: number; areaSqFt?: number }>;
  diagramUrl?: string;
  roofGeometry: RoofGeometry;
  mapCenter?: { lat: number; lng: number };
  imageryDate?: string;
}

const GOOGLE_SOLAR_API_BASE = "https://solar.googleapis.com/v1";
const GOOGLE_GEOCODING_API_BASE = "https://maps.googleapis.com/maps/api";

const SQ_METERS_TO_SQ_FEET = 10.7639;
const METERS_TO_FEET = 3.28084;

export class GoogleSolarClient {
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.GOOGLE_API_KEY || "";
    if (!this.apiKey) {
      console.warn("GOOGLE_API_KEY not configured. Solar API measurements will use fallback data.");
    }
  }

  async geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    if (!this.apiKey) return null;

    try {
      const params = new URLSearchParams({
        address,
        key: this.apiKey,
      });

      const response = await fetch(`${GOOGLE_GEOCODING_API_BASE}/geocode/json?${params}`);
      if (!response.ok) {
        console.error("Geocoding failed:", response.statusText);
        return null;
      }

      const data = (await response.json()) as {
        results: Array<{ geometry: { location: { lat: number; lng: number } } }>;
      };

      if (data.results.length === 0) {
        console.warn("No geocoding results for address:", address);
        return null;
      }

      const location = data.results[0].geometry.location;
      return { lat: location.lat, lng: location.lng };
    } catch (error) {
      console.error("Geocoding error:", error);
      return null;
    }
  }

  async getSolarMeasurement(address: string): Promise<MeasurementData> {
    if (!this.apiKey) {
      return this.getFallbackMeasurement(address);
    }

    try {
      const location = await this.geocodeAddress(address);
      if (!location) {
        return this.getFallbackMeasurement(address);
      }

      const params = new URLSearchParams({
        location: `${location.lat},${location.lng}`,
        key: this.apiKey,
      });

      const response = await fetch(`${GOOGLE_SOLAR_API_BASE}/buildingInsights:findClosest?${params}`);

      if (!response.ok) {
        console.warn("Solar API request failed:", response.statusText);
        return this.getFallbackMeasurement(address);
      }

      const data = (await response.json()) as SolarAPIResponse;
      return this.processSolarData(data);
    } catch (error) {
      console.error("Solar API error:", error);
      return this.getFallbackMeasurement(address);
    }
  }

  private azimuthToCompass(azimuth: number): string {
    const normalized = ((azimuth % 360) + 360) % 360;
    const directions = [
      { min: 0, max: 22.5, label: "North" },
      { min: 22.5, max: 67.5, label: "Northeast" },
      { min: 67.5, max: 112.5, label: "East" },
      { min: 112.5, max: 157.5, label: "Southeast" },
      { min: 157.5, max: 202.5, label: "South" },
      { min: 202.5, max: 247.5, label: "Southwest" },
      { min: 247.5, max: 292.5, label: "West" },
      { min: 292.5, max: 337.5, label: "Northwest" },
      { min: 337.5, max: 360, label: "North" },
    ];
    return directions.find(d => normalized >= d.min && normalized < d.max)?.label ?? "North";
  }

  private processSolarData(data: SolarAPIResponse): MeasurementData {
    const { solarPotential } = data;

    const orientationCounts: Record<string, number> = {};
    const segments = solarPotential.roofSegmentStats.map((segment) => {
      const areaSqFt = Math.round(segment.area.squareMeters * SQ_METERS_TO_SQ_FEET);
      const azimuth = Math.round(segment.azimuthDegrees);
      let orientation = segment.orientation || this.azimuthToCompass(azimuth);
      orientation = orientation.charAt(0).toUpperCase() + orientation.slice(1).toLowerCase();
      if (orientation === "North_east") orientation = "Northeast";
      if (orientation === "North_west") orientation = "Northwest";
      if (orientation === "South_east") orientation = "Southeast";
      if (orientation === "South_west") orientation = "Southwest";

      orientationCounts[orientation] = (orientationCounts[orientation] || 0) + 1;
      const count = orientationCounts[orientation];
      const label = count > 1 ? `${orientation} ${count}` : orientation;

      return {
        areaSqFt,
        pitchDegrees: Math.round(segment.pitchDegrees),
        azimuthDegrees: azimuth,
        orientation: label,
      };
    });

    const totalAreaSqFt = segments.reduce((sum, s) => sum + s.areaSqFt, 0);

    const ridgeLinFt = this.estimateRidgeLength(segments, totalAreaSqFt);
    const hipLinFt = this.estimateHipLength(segments, totalAreaSqFt);
    const valleyLinFt = this.estimateValleyLength(segments, totalAreaSqFt);
    const eavePerimeterLinFt = this.estimateEavePerimeter(totalAreaSqFt, segments);
    const rakeLinFt = this.estimateRakeLength(segments, totalAreaSqFt);
    const wallIntersectionLinFt = this.estimateWallIntersections(segments);

    const totalSqFt = totalAreaSqFt || Math.round(solarPotential.maxArraySqFt) || 0;

    const pitchData = segments.map((seg) => ({
      side: seg.orientation,
      pitch: seg.pitchDegrees,
      areaSqFt: seg.areaSqFt,
    }));

    // Build satellite map URL using actual building center coordinates
    const mapCenter = data.center
      ? { lat: data.center.latitude, lng: data.center.longitude }
      : null;

    const diagramUrl = mapCenter
      ? `https://maps.googleapis.com/maps/api/staticmap?center=${mapCenter.lat},${mapCenter.lng}&zoom=19&size=640x400&maptype=satellite&style=feature:all|element:labels|visibility:off&key=${this.apiKey}`
      : undefined;

    let imageryDate: string | undefined;
    if (data.imageryDate && data.imageryDate.year && data.imageryDate.month && data.imageryDate.day) {
      const { year, month, day } = data.imageryDate;
      const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (!isNaN(new Date(candidate).getTime())) {
        imageryDate = candidate;
      }
    }
    const valleyCount = this.estimateValleyCount(segments);

    return {
      totalSqFt: totalSqFt || 0,
      pitchData: pitchData.length > 0 ? pitchData : this.getDefaultPitchData(),
      diagramUrl,
      mapCenter: mapCenter ?? undefined,
      imageryDate,
      roofGeometry: {
        segments,
        totalAreaSqFt,
        ridgeLinFt,
        hipLinFt,
        valleyCount,
        valleyLinFt,
        eavePerimeterLinFt,
        rakeLinFt,
        wallIntersectionLinFt,
      },
    };
  }

  private estimateRidgeLength(segments: { areaSqFt: number; pitchDegrees: number }[], totalArea: number): number {
    const avgWidth = Math.sqrt(totalArea);
    return Math.round(avgWidth * 0.6);
  }

  private estimateHipLength(segments: { areaSqFt: number; pitchDegrees: number }[], totalArea: number): number {
    if (segments.length <= 2) return 0;
    const avgDim = Math.sqrt(totalArea);
    return Math.round(avgDim * 0.4 * Math.min(segments.length - 2, 4));
  }

  private estimateValleyLength(segments: { areaSqFt: number; pitchDegrees: number }[], totalArea: number): number {
    if (segments.length <= 2) return 0;
    const avgDim = Math.sqrt(totalArea);
    const pitches = segments.map(s => s.pitchDegrees);
    const uniquePitches = new Set(pitches);
    const intersections = Math.max(0, segments.length - 2);
    const complexityFactor = uniquePitches.size >= 3 ? 0.5 : 0.35;
    return Math.round(avgDim * complexityFactor * Math.min(intersections, 4));
  }

  private estimateEavePerimeter(totalArea: number, segments: { areaSqFt: number; pitchDegrees: number }[]): number {
    const avgDim = Math.sqrt(totalArea);
    const perimeterFactor = segments.length >= 4 ? 3.2 : 2.8;
    return Math.round(avgDim * perimeterFactor);
  }

  private estimateValleyCount(segments: { areaSqFt: number; pitchDegrees: number }[]): number {
    if (segments.length <= 2) return 0;
    const pitches = segments.map(s => Math.round(s.pitchDegrees));
    const uniquePitches = new Set(pitches);
    if (uniquePitches.size >= 3) return Math.max(2, segments.length - 2);
    if (segments.length >= 4) return Math.floor((segments.length - 2) / 2);
    return 0;
  }

  private estimateRakeLength(segments: { areaSqFt: number; pitchDegrees: number }[], totalArea: number): number {
    if (segments.length === 0) return 0;
    const avgDim = Math.sqrt(totalArea);
    const avgPitchRad = segments.reduce((s, seg) => s + seg.pitchDegrees, 0) / segments.length * (Math.PI / 180);
    const slopeLength = avgDim / (2 * Math.cos(avgPitchRad));
    const gableEnds = segments.length <= 2 ? 2 : Math.max(2, Math.round(segments.length * 0.5));
    return Math.round(slopeLength * 2 * gableEnds * 0.5);
  }

  private estimateWallIntersections(segments: { areaSqFt: number }[]): number {
    if (segments.length <= 2) return 0;
    return Math.round(segments.length * 6);
  }

  private getFallbackMeasurement(address: string): MeasurementData {
    console.info("Using fallback measurement data for:", address);
    const totalSqFt = Math.floor(Math.random() * 2000) + 1500;
    const directions = this.getDefaultPitchData();
    const perFace = Math.round(totalSqFt / directions.length);

    const segments = directions.map((p) => ({
      areaSqFt: perFace,
      pitchDegrees: p.pitch,
      azimuthDegrees: ({ North: 0, South: 180, East: 90, West: 270 } as Record<string, number>)[p.side] || 0,
      orientation: p.side,
    }));

    const pitchData = segments.map((s) => ({
      side: s.orientation,
      pitch: s.pitchDegrees,
      areaSqFt: s.areaSqFt,
    }));

    const avgDim = Math.sqrt(totalSqFt);

    return {
      totalSqFt,
      pitchData,
      diagramUrl: `https://picsum.photos/seed/${address.replace(/\s/g, '')}/800/600`,
      roofGeometry: {
        segments,
        totalAreaSqFt: totalSqFt,
        ridgeLinFt: Math.round(avgDim * 0.6),
        hipLinFt: Math.round(avgDim * 0.8),
        valleyLinFt: Math.round(avgDim * 0.5),
        eavePerimeterLinFt: Math.round(avgDim * 3.0),
        rakeLinFt: Math.round(avgDim * 0.7),
        wallIntersectionLinFt: Math.round(segments.length * 6),
      },
    };
  }

  private getDefaultPitchData(): Array<{ side: string; pitch: number }> {
    return [
      { side: "North", pitch: Math.floor(Math.random() * 20) + 10 },
      { side: "South", pitch: Math.floor(Math.random() * 20) + 10 },
      { side: "East", pitch: Math.floor(Math.random() * 20) + 10 },
      { side: "West", pitch: Math.floor(Math.random() * 20) + 10 },
    ];
  }
}

export const solarClient = new GoogleSolarClient();
