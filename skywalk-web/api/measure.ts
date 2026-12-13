import { createHash, timingSafeEqual } from "node:crypto";

type RoofGeometry = {
  segments: Array<{ areaSqFt: number; pitchDegrees: number; azimuthDegrees: number; orientation: string }>;
  totalAreaSqFt: number;
  ridgeLinFt: number; hipLinFt: number; valleyLinFt: number;
  eavePerimeterLinFt: number; rakeLinFt: number; wallIntersectionLinFt: number; valleyCount: number;
};
type MeasurementData = {
  totalSqFt: number; pitchData: Array<{ side: string; pitch: number; areaSqFt?: number }>;
  roofGeometry: RoofGeometry; mapCenter?: {lat:number;lng:number}; imageryDate?: string;
};

type Point = { lat: number; lng: number };
type GooglePoint = { latitude: number; longitude: number };
type GeocodeResult = {
  partial_match?: boolean;
  types?: string[];
  geometry?: { location?: Point; location_type?: string };
};
type SolarResponse = {
  center?: GooglePoint;
  boundingBox?: { sw?: GooglePoint; ne?: GooglePoint };
  imageryDate?: { year?: number; month?: number; day?: number };
  imageryQuality?: string;
  solarPotential?: {
    wholeRoofStats?: { areaMeters2?: number };
    roofSegmentStats?: Array<{
      stats?: { areaMeters2?: number };
      pitchDegrees?: number;
      azimuthDegrees?: number;
    }>;
  };
};


const SQ_METERS_TO_SQ_FEET = 10.7639104167;
const DIRECTIONS = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];

export class SolarMeasurementError extends Error {
  constructor(public readonly status: 422 | 503, message: string) {
    super(message);
    this.name = "SolarMeasurementError";
  }
}

const unavailable = () => new SolarMeasurementError(503, "Aerial measurement is temporarily unavailable. No roof report was created. Try again later.");
const noMatch = () => new SolarMeasurementError(422, "No reliable aerial measurement was found for this roof. Check the full street address or measure it on site.");
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const positive = (value: unknown): value is number => finite(value) && value > 0;
const point = (value?: Point): value is Point => !!value && finite(value.lat) && finite(value.lng) && Math.abs(value.lat) <= 90 && Math.abs(value.lng) <= 180;
const googlePoint = (value?: GooglePoint): Point | undefined => {
  const candidate = value && { lat: value.latitude, lng: value.longitude };
  return point(candidate) ? candidate : undefined;
};

function providerFailure(stage: "geocode" | "solar", http: number, body: unknown) {
  const value = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const wrapped = value.error && typeof value.error === "object" ? value.error as Record<string, unknown> : value;
  const statuses = ["REQUEST_DENIED", "OVER_DAILY_LIMIT", "OVER_QUERY_LIMIT", "UNKNOWN_ERROR", "INVALID_REQUEST", "PERMISSION_DENIED", "RESOURCE_EXHAUSTED", "UNAUTHENTICATED", "FAILED_PRECONDITION"];
  const providerStatus = statuses.find(status => status === wrapped.status) ?? "unclassified";
  const reasons = ["API_KEY_INVALID", "API_KEY_SERVICE_BLOCKED", "API_KEY_IP_ADDRESS_BLOCKED", "API_KEY_HTTP_REFERRER_BLOCKED", "BILLING_DISABLED", "SERVICE_DISABLED", "RATE_LIMIT_EXCEEDED", "QUOTA_EXCEEDED"];
  const details = Array.isArray(wrapped.details) ? wrapped.details : [];
  const reported = reasons.find(reason => details.some(detail => detail && typeof detail === "object" && detail.reason === reason));
  const message = typeof wrapped.error_message === "string" ? wrapped.error_message : "";
  const inferred = /billing/i.test(message) ? "BILLING" : /referer|referrer|IP address|not authorized to use this API|not allowed/i.test(message) ? "KEY_RESTRICTION" : /not enabled|has not been used|disabled/i.test(message) ? "API_NOT_ENABLED" : /invalid.*key|key.*invalid/i.test(message) ? "API_KEY_INVALID" : "unclassified";
  console.warn("skywalk_provider_failure", { stage, http, providerStatus, reason: reported ?? inferred });
}

export class GoogleSolarClient {
  constructor(
    private readonly apiKey = process.env.GOOGLE_API_KEY?.trim() || "",
    private readonly request: typeof fetch = (...args) => fetch(...args),
  ) {}

  private async lookupAddress(address: string, requireRooftop: boolean): Promise<Point | null> {
    const params = new URLSearchParams({ address, key: this.apiKey });
    const response = await this.request(`https://maps.googleapis.com/maps/api/geocode/json?${params}`, { signal: AbortSignal.timeout(8000) });
    const data = await response.json().catch(() => null) as { status?: string; results?: GeocodeResult[] } | null;
    if (!response.ok || !data) { providerFailure("geocode", response.status, data); throw unavailable(); }
    if (data.status === "ZERO_RESULTS") return null;
    if (data.status !== "OK" || !Array.isArray(data.results)) { providerFailure("geocode", response.status, data); throw unavailable(); }
    const first = data.results[0];
    if (!first || first.partial_match || !point(first.geometry?.location)) return null;
    if (requireRooftop && (
      first.geometry.location_type !== "ROOFTOP" ||
      !first.types?.some(type => type === "street_address" || type === "premise" || type === "subpremise")
    )) return null;
    return first.geometry.location;
  }

  async geocodeAddress(address: string): Promise<Point | null> {
    if (!this.apiKey) return null;
    try {
      return await this.lookupAddress(address, false);
    } catch {
      return null;
    }
  }

  async getSolarMeasurement(address: string): Promise<MeasurementData> {
    if (!this.apiKey) throw unavailable();

    try {
      const location = await this.lookupAddress(address, true);
      if (!location) throw noMatch();
      const params = new URLSearchParams({
        "location.latitude": String(location.lat),
        "location.longitude": String(location.lng),
        requiredQuality: "HIGH",
        key: this.apiKey,
      });
      const response = await this.request(`https://solar.googleapis.com/v1/buildingInsights:findClosest?${params}`, { signal: AbortSignal.timeout(10000) });
      if (response.status === 404) throw noMatch();
      if (!response.ok) { providerFailure("solar", response.status, await response.json().catch(() => null)); throw unavailable(); }

      const data = await response.json() as SolarResponse;
      const sw = googlePoint(data.boundingBox?.sw);
      const ne = googlePoint(data.boundingBox?.ne);
      // findClosest can return a neighboring building. Do not assign its
      // measurements to this address when the rooftop point is outside the bounds.
      if (!sw || !ne || location.lat < sw.lat || location.lat > ne.lat ||
          location.lng < sw.lng || location.lng > ne.lng) throw noMatch();

      const totalAreaMeters = data.solarPotential?.wholeRoofStats?.areaMeters2;
      const stats = data.solarPotential?.roofSegmentStats;
      if (data.imageryQuality !== "HIGH" || !positive(totalAreaMeters) || !Array.isArray(stats) || !stats.length) throw noMatch();

      const segments = stats.map(segment => {
        const area = segment?.stats?.areaMeters2;
        const pitch = segment?.pitchDegrees;
        const azimuth = segment?.azimuthDegrees;
        if (!positive(area) || !finite(pitch) || pitch < 0 || pitch >= 90 || !finite(azimuth) || azimuth < 0 || azimuth > 360) throw noMatch();
        return {
          areaSqFt: Math.round(area * SQ_METERS_TO_SQ_FEET),
          pitchDegrees: pitch,
          azimuthDegrees: azimuth,
          orientation: DIRECTIONS[Math.round(azimuth / 45) % 8],
        };
      });
      const totalAreaSqFt = Math.round(totalAreaMeters * SQ_METERS_TO_SQ_FEET);
      if (!Number.isSafeInteger(totalAreaSqFt) || totalAreaSqFt < 1 || segments.some(segment => !Number.isSafeInteger(segment.areaSqFt) || segment.areaSqFt < 1)) throw noMatch();
      const { year, month, day } = data.imageryDate ?? {};
      const imageryDate = year && month && day
        ? `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
        : undefined;

      return {
        totalSqFt: totalAreaSqFt,
        pitchData: segments.map(segment => ({ side: segment.orientation, pitch: segment.pitchDegrees, areaSqFt: segment.areaSqFt })),
        mapCenter: googlePoint(data.center) ?? location,
        imageryDate,
        // Building Insights supplies area and pitch, not edge measurements.
        // Existing edge allowances are preliminary and require field verification.
        roofGeometry: {
          segments,
          totalAreaSqFt,
          ridgeLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.6),
          hipLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.8),
          valleyLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.5),
          eavePerimeterLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 3),
          rakeLinFt: Math.round(Math.sqrt(totalAreaSqFt) * 0.7),
          wallIntersectionLinFt: segments.length * 6,
          valleyCount: Math.max(2, Math.floor(segments.length / 2)),
        },
        // Never send a server API key in a client-visible imagery URL.
      };
    } catch (error) {
      if (error instanceof SolarMeasurementError) throw error;
      throw unavailable();
    }
  }
}


const digest = (s: string) => createHash("sha256").update(s).digest();

export async function GET() {
  return Response.json({ available: !!(process.env.SKYWALK_SOLAR_ENABLED === "true" &&
    process.env.GOOGLE_API_KEY?.trim() && (process.env.SKYWALK_ACCESS_CODE?.length ?? 0) >= 32) },
    { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const send = (message: string, status: number) => Response.json({message}, {status, headers: {"Cache-Control":"no-store"}});
  const code = process.env.SKYWALK_ACCESS_CODE;
  const key = process.env.GOOGLE_API_KEY?.trim();
  if (process.env.SKYWALK_SOLAR_ENABLED !== "true" || !code || code.length < 32 || !key) {
    return send("Satellite lookup is offline. Enter field dimensions to build a takeoff.", 503);
  }
  const presented = request.headers.get("authorization") ?? "";
  if (presented.length > 1024 || !timingSafeEqual(digest(presented), digest("Bearer " + code))) return send("Access code required.",401);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return send("Send a JSON address.",415);
  try {
    const body = await request.text();
    if (body.length > 2048) return send("Address is too long.",413);
    const { address } = JSON.parse(body);
    if (typeof address !== "string" || address.trim().length < 8 || address.length > 250) {
      return send("Enter the full street address, city, state and ZIP.",400);
    }
    const m = await new GoogleSolarClient(key).getSolarMeasurement(address.trim());
    return Response.json({ totalSqFt: m.totalSqFt, faces: m.pitchData, imageryDate: m.imageryDate ?? null },
      {headers: {"Cache-Control":"no-store"}});
  } catch (error) {
    if (error instanceof SolarMeasurementError) return send(error.message,error.status);
    if (error instanceof SyntaxError || error instanceof TypeError) return send("Enter a valid street address.",400);
    return send("Satellite lookup is temporarily unavailable.",503);
  }
}


export default { fetch(request: Request) {
  if (request.method === "GET") return GET();
  if (request.method === "POST") return POST(request);
  return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
} };
