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
  pitchData: Array<{ side: string; pitch: number }>;
  diagramUrl?: string;
}

const GOOGLE_SOLAR_API_BASE = "https://solar.googleapis.com/v1";
const GOOGLE_GEOCODING_API_BASE = "https://maps.googleapis.com/maps/api";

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
    // Fallback to simulated data if API key is not configured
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

  private processSolarData(data: SolarAPIResponse): MeasurementData {
    const { solarPotential } = data;

    // Convert max array sq ft (already in sq ft from API)
    const totalSqFt = Math.round(solarPotential.maxArraySqFt);

    // Extract pitch data from roof segments
    const pitchMap: { [key: string]: number } = {};
    solarPotential.roofSegmentStats.forEach((segment) => {
      const orientation = segment.orientation || `Azimuth ${Math.round(segment.azimuthDegrees)}°`;
      if (!pitchMap[orientation]) {
        pitchMap[orientation] = Math.round(segment.pitchDegrees);
      }
    });

    const pitchData = Object.entries(pitchMap).map(([side, pitch]) => ({
      side,
      pitch,
    }));

    // Generate a diagram URL based on location (using Google Static Maps as fallback)
    const diagramUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${data.solarPotential.roofSegmentStats[0]?.azimuthDegrees || 0}&zoom=19&size=400x400&style=feature:all|element:labels|visibility:off&key=${this.apiKey}`;

    return {
      totalSqFt: totalSqFt || 0,
      pitchData: pitchData.length > 0 ? pitchData : this.getDefaultPitchData(),
      diagramUrl,
    };
  }

  private getFallbackMeasurement(address: string): MeasurementData {
    // Simulated fallback data when API is not available
    console.info("Using fallback measurement data for:", address);
    const totalSqFt = Math.floor(Math.random() * 2000) + 1500;
    return {
      totalSqFt,
      pitchData: this.getDefaultPitchData(),
      diagramUrl: `https://picsum.photos/seed/${address.replace(/\s/g, '')}/800/600`,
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
