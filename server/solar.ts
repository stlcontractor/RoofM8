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

export class GoogleSolarClient {
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.GOOGLE_API_KEY || "";
    if (!this.apiKey) {
      console.warn("GOOGLE_API_KEY not configured. Using fallback data.");
    }
  }

  async geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    if (!this.apiKey) return null;

    try {
      const params = new URLSearchParams({ address, key: this.apiKey });
      const response = await fetch(`${GOOGLE_GEOCODING_API_BASE}/geocode/json?${params}`);
      
      if (!response.ok) return null;

      const data = await response.json() as any;
      if (!data.results?.[0 0].geometry.location;
      return { lat, lng };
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
        return this.getFallbackMeasurement(address);
      }

      const data = await response.json() as SolarAPIResponse;
      
      return this.processSolarData(data, location);
    } catch (error) {
      console.error("Solar API error:", error);
      return this.getFallbackMeasurement(address);
    }
  }

  private async processSolarData(data: SolarAPIResponse, location: { lat: number; lng: number }): Promise<MeasurementData> {
    const { solarPotential } = data;

    const segments = solarPotential.roofSegmentStats.map((segment) => ({
      areaSqFt: Math.round(segment.area.squareMeters * SQ_METERS_TO_SQ_FEET),
      pitchDegrees: Math.round(segment.pitchDegrees),
      azimuthDegrees: Math.round(segment.azimuthDegrees),
      orientation: this.azimuthToCompass(segment.azimuthDegrees),
    }));

    const totalAreaSqFt = segments.reduce((sum, s) => sum + s.areaSqFt, 0);

    const pitchData = segments.map(s => ({
      side: s.orientation,
      pitch: s.pitchDegrees,
      areaSqFt: s.areaSqFt,
    }));

    const diagramUrl = await this.getDataLayers(location);

    let imageryDate: string | undefined;
    if (data.imageryDate?.year && data.imageryDate?.month && data.imageryDate?.day) {
      imageryDate = `${data.imageryDate.year}-${String(data.imageryDate.month).padStart(2, '0')}-${String(data.imageryDate.day).padStart(2, '0')}`;
    }

    return {
      totalSqFt: totalAreaSqFt || Math.round(solarPotential.maxArraySqFt) || 1800,
      pitchData: pitchData.length > 0 ? pitchData : this.getDefaultPitchData(),
      diagramUrl,
      mapCenter: data.center ? { lat: data.center.latitude, lng: data.center.longitude } : undefined,
      imageryDate,
      roofGeometry: {
        segments,
        totalAreaSqFt,
        ridgeLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.6),
        hipLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.8),
        valleyLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.5),
        eavePerimeterLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 3.0),
        rakeLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.7),
        wallIntersectionLinFt: Math.round(segments.length * 6),
        valleyCount: this.estimateValleyCount(segments),
      },
    };
  }

  private async getDataLayers(location: { lat: number; lng: number }): Promise<string | undefined> {
    try {
      const params = new URLSearchParams({
        location: `${location.lat},${location.lng}`,
        radiusMeters: "50",
        key: this.apiKey,
      });

      const response = await fetch(`${GOOGLE_SOLAR_API_BASE}/dataLayers:get?${params}`);
      if (!response.ok) return undefined;

      const data = await response.json() as any;
      return data.rgbUrl ? `${data.rgbUrl}&key=${this.apiKey}` : undefined;
    } catch (e) {
      console.error("Failed to get satellite image:", e);
      return undefined;
    }
  }

  private azimuthToCompass(azimuth: number): string {
    const directions = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];
    const index = Math.round(((azimuth % 360) + 360) % 360 / 45) % 8;
    return directions ;
  }

  private getFallbackMeasurement(address: string): MeasurementData {
    console.info("Using fallback measurement for:", address);
    const totalSqFt = 1800;
    const pitchData = this.getDefaultPitchData();

    return {
      totalSqFt,
      pitchData,
      diagramUrl: `https://picsum.photos/id/${Math.floor(Math.random()*1000)}/800/500`,
      roofGeometry: {
        segments: [],
        totalAreaSqFt: totalSqFt,
        ridgeLinFt: 45,
        hipLinFt: 60,
        valleyLinFt: 35,
        eavePerimeterLinFt: 180,
        rakeLinFt: 50,
        wallIntersectionLinFt: 24,
        valleyCount: 2,
      },
    };
  }

  private getDefaultPitchData() {
    return [
      { side: "North", pitch: 12 },
      { side: "South", pitch: 8 },
      { side: "East", pitch: 15 },
      { side: "West", pitch: 10 }, ]): number {
    return Math.max(2, Math.floor(segments.length / 2));
  }
}

export const solarClient = new GoogleSolarClient();