import { createHash, timingSafeEqual } from "node:crypto";
import { GoogleSolarClient, SolarMeasurementError } from "../lib/solar.ts";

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
