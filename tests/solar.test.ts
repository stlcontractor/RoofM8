import assert from "node:assert/strict";
import test from "node:test";
import { GoogleSolarClient, SolarMeasurementError } from "../server/solar";

const geo = {
  status: "OK",
  results: [{ types: ["street_address"], geometry: { location_type: "ROOFTOP", location: { lat: 38.6, lng: -90.2 } } }],
};
const roof = {
  imageryQuality: "HIGH",
  imageryDate: { year: 2025, month: 2, day: 3 },
  boundingBox: { sw: { latitude: 38.5999, longitude: -90.2001 }, ne: { latitude: 38.6001, longitude: -90.1999 } },
  solarPotential: {
    wholeRoofStats: { areaMeters2: 152 },
    roofSegmentStats: [
      { stats: { areaMeters2: 75 }, pitchDegrees: 24.5, azimuthDegrees: 90 },
      { stats: { areaMeters2: 75 }, pitchDegrees: 24.5, azimuthDegrees: 270 },
    ],
  },
};
const build = (geocode: unknown = geo, insights: unknown = roof, status = 200) => {
  const urls: URL[] = [];
  const client = new GoogleSolarClient("fixture-key", async input => {
    const url = new URL(String(input));
    urls.push(url);
    if (url.hostname === "maps.googleapis.com") return Response.json(geocode);
    return Response.json(insights, { status });
  });
  return { client, urls };
};
const isStatus = (status: number) => (error: unknown) =>
  error instanceof SolarMeasurementError && error.status === status && !error.message.includes("fixture-key");

test("uses documented coordinates and returns whole-roof area and facet pitch without exposing a server key", async () => {
  const { client, urls } = build();
  const report = await client.getSolarMeasurement("100 Example St");
  assert.equal(urls.length, 2);
  assert.equal(urls[1].pathname, "/v1/buildingInsights:findClosest");
  assert.equal(urls[1].searchParams.get("location.latitude"), "38.6");
  assert.equal(urls[1].searchParams.get("location.longitude"), "-90.2");
  assert.equal(urls[1].searchParams.get("requiredQuality"), "HIGH");
  assert.equal(report.totalSqFt, 1636);
  assert.equal(report.roofGeometry.totalAreaSqFt, report.totalSqFt);
  assert.deepEqual(report.pitchData.map(pitch => [pitch.side, pitch.pitch, pitch.areaSqFt]), [["East", 24.5, 807], ["West", 24.5, 807]]);
  assert.equal(report.imageryDate, "2025-02-03");
  assert.equal(report.diagramUrl, undefined);
  assert.doesNotMatch(JSON.stringify(report), /fixture-key/);
});

test("missing provider configuration fails without an external request", async () => {
  const client = new GoogleSolarClient("", async () => assert.fail("unexpected request"));
  await assert.rejects(client.getSolarMeasurement("100 Example St"), isStatus(503));
});

test("rejects partial and approximate addresses before looking up roof data", async () => {
  for (const result of [
    { ...geo.results[0], partial_match: true },
    { ...geo.results[0], geometry: { ...geo.results[0].geometry, location_type: "APPROXIMATE" } },
  ]) {
    const { client, urls } = build({ ...geo, results: [result] });
    await assert.rejects(client.getSolarMeasurement("Example St"), isStatus(422));
    assert.equal(urls.length, 1);
  }
});

test("rejects a neighboring building even when Google returns an otherwise valid roof", async () => {
  const { client } = build(geo, { ...roof, boundingBox: {
    sw: { latitude: 38.601, longitude: -90.2001 },
    ne: { latitude: 38.602, longitude: -90.1999 },
  } });
  await assert.rejects(client.getSolarMeasurement("100 Example St"), isStatus(422));
});

test("rejects missing area, missing facets, invalid pitch and low quality", async () => {
  const bad = [
    { ...roof, imageryQuality: "LOW" },
    { ...roof, solarPotential: { ...roof.solarPotential, wholeRoofStats: {} } },
    { ...roof, solarPotential: { ...roof.solarPotential, roofSegmentStats: [] } },
    { ...roof, solarPotential: { ...roof.solarPotential, roofSegmentStats: [{ ...roof.solarPotential.roofSegmentStats[0], pitchDegrees: 93 }] } },
  ];
  for (const response of bad) await assert.rejects(build(geo, response).client.getSolarMeasurement("100 Example St"), isStatus(422));
});

test("handles no coverage, provider outage and network failures without fake output", async () => {
  await assert.rejects(build(geo, {}, 404).client.getSolarMeasurement("100 Example St"), isStatus(422));
  await assert.rejects(build(geo, {}, 429).client.getSolarMeasurement("100 Example St"), isStatus(503));
  const client = new GoogleSolarClient("fixture-key", async () => { throw new Error("fixture-key"); });
  await assert.rejects(client.getSolarMeasurement("100 Example St"), isStatus(503));
});
