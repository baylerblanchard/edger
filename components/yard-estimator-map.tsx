"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
    Crosshair,
    Layers,
    MapPin,
    RotateCcw,
    Trash2,
    Loader2,
    Ruler,
} from "lucide-react";
import { tierFromSqft, YardSize } from "@/lib/pricing";

export interface YardMeasurement {
    sqft: number;
    tier: YardSize;
    latitude: number;
    longitude: number;
}

interface YardEstimatorMapProps {
    address?: string;
    onMeasure: (measurement: YardMeasurement | null) => void;
    onAddressPin?: (coords: { latitude: number; longitude: number }) => void;
}

interface LatLngPoint {
    lat: number;
    lng: number;
}

const EARTH_RADIUS_M = 6371000;
const SQ_METERS_TO_SQ_FT = 10.7639104167;

function calculatePolygonSqft(points: LatLngPoint[]): number {
    if (points.length < 3) return 0;

    const avgLatRad =
        (points.reduce((sum, p) => sum + p.lat, 0) / points.length) * (Math.PI / 180);
    const cosLat = Math.cos(avgLatRad);

    const originLat = points[0].lat;
    const originLng = points[0].lng;

    const projected = points.map((p) => {
        const x = ((p.lng - originLng) * Math.PI) / 180 * EARTH_RADIUS_M * cosLat;
        const y = ((p.lat - originLat) * Math.PI) / 180 * EARTH_RADIUS_M;
        return { x, y };
    });

    let area2 = 0;
    for (let i = 0; i < projected.length; i++) {
        const curr = projected[i];
        const next = projected[(i + 1) % projected.length];
        area2 += curr.x * next.y - next.x * curr.y;
    }

    const areaSqMeters = Math.abs(area2) / 2;
    return Math.round(areaSqMeters * SQ_METERS_TO_SQ_FT);
}

function getCentroid(points: LatLngPoint[]): LatLngPoint {
    const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
    const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
    return { lat, lng };
}

export function YardEstimatorMap({
    address,
    onMeasure,
    onAddressPin,
}: YardEstimatorMapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<any>(null);
    const tileLayerRef = useRef<any>(null);
    const polygonRef = useRef<any>(null);
    const vertexMarkersRef = useRef<any[]>([]);
    const onMeasureRef = useRef(onMeasure);
    const onAddressPinRef = useRef(onAddressPin);

    onMeasureRef.current = onMeasure;
    onAddressPinRef.current = onAddressPin;

    const [points, setPoints] = useState<LatLngPoint[]>([]);
    const [mapReady, setMapReady] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [satellite, setSatellite] = useState(true);
    const [locating, setLocating] = useState(false);
    const [statusNote, setStatusNote] = useState<string | null>(null);

    const applyTileLayer = useCallback((isSatellite: boolean) => {
        const L = (window as any).L;
        if (!mapRef.current || !L) return;

        if (tileLayerRef.current) {
            mapRef.current.removeLayer(tileLayerRef.current);
        }

        const url = isSatellite
            ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

        const attribution = isSatellite
            ? "Imagery &copy; Esri"
            : "&copy; OpenStreetMap contributors";

        tileLayerRef.current = L.tileLayer(url, {
            attribution,
            maxZoom: 20,
            maxNativeZoom: 19,
        }).addTo(mapRef.current);
    }, []);

    useEffect(() => {
        let cancelled = false;

        const initMap = async () => {
            if (typeof window === "undefined" || mapRef.current) return;

            try {
                if (!document.getElementById("leaflet-css")) {
                    const link = document.createElement("link");
                    link.id = "leaflet-css";
                    link.rel = "stylesheet";
                    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
                    document.head.appendChild(link);
                }

                if (!(window as any).L) {
                    await new Promise<void>((resolve, reject) => {
                        const script = document.createElement("script");
                        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
                        script.onload = () => resolve();
                        script.onerror = () => reject(new Error("Failed to load Leaflet"));
                        document.head.appendChild(script);
                    });
                }

                const L = (window as any).L;
                if (!cancelled && containerRef.current && L) {
                    const map = L.map(containerRef.current, {
                        center: [30.2672, -97.7431],
                        zoom: 17,
                        maxZoom: 20,
                    });

                    mapRef.current = map;
                    applyTileLayer(true);

                    map.on("click", (e: any) => {
                        const { lat, lng } = e.latlng;
                        setPoints((prev) => [...prev, { lat, lng }]);
                    });

                    setMapReady(true);
                }
            } catch {
                if (!cancelled) setLoadFailed(true);
            }
        };

        initMap();

        return () => {
            cancelled = true;
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, [applyTileLayer]);

    // Update tile layer when toggling Satellite / Street
    useEffect(() => {
        if (mapReady) {
            applyTileLayer(satellite);
        }
    }, [satellite, mapReady, applyTileLayer]);

    // Sync polygon, vertex markers, and calculated area
    useEffect(() => {
        const L = (window as any).L;
        if (!mapReady || !mapRef.current || !L) return;

        vertexMarkersRef.current.forEach((m) => m.remove());
        vertexMarkersRef.current = [];
        if (polygonRef.current) {
            polygonRef.current.remove();
            polygonRef.current = null;
        }

        points.forEach((pt) => {
            const marker = L.circleMarker([pt.lat, pt.lng], {
                radius: 6,
                color: "#ffffff",
                weight: 2,
                fillColor: "#16a34a",
                fillOpacity: 1,
            }).addTo(mapRef.current);
            vertexMarkersRef.current.push(marker);
        });

        if (points.length >= 2) {
            const coords = points.map((p) => [p.lat, p.lng]);
            polygonRef.current =
                points.length >= 3
                    ? L.polygon(coords, {
                          color: "#22c55e",
                          weight: 2.5,
                          fillColor: "#22c55e",
                          fillOpacity: 0.32,
                      }).addTo(mapRef.current)
                    : L.polyline(coords, {
                          color: "#22c55e",
                          weight: 2.5,
                          dashArray: "6, 6",
                      }).addTo(mapRef.current);
        }

        if (points.length >= 3) {
            const sqft = calculatePolygonSqft(points);
            const centroid = getCentroid(points);
            if (sqft > 0) {
                onMeasureRef.current({
                    sqft,
                    tier: tierFromSqft(sqft),
                    latitude: Number(centroid.lat.toFixed(6)),
                    longitude: Number(centroid.lng.toFixed(6)),
                });
            }
        } else {
            onMeasureRef.current(null);
            if (points.length === 1) {
                onAddressPinRef.current?.({
                    latitude: Number(points[0].lat.toFixed(6)),
                    longitude: Number(points[0].lng.toFixed(6)),
                });
            }
        }
    }, [points, mapReady]);

    const handleLocateAddress = async () => {
        if (!address?.trim() || !mapRef.current) {
            setStatusNote("Enter your street address above first.");
            return;
        }
        setLocating(true);
        setStatusNote(null);
        try {
            const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
                address.trim()
            )}`;
            const res = await fetch(url);
            if (res.ok) {
                const results = await res.json();
                if (results.length > 0) {
                    const lat = parseFloat(results[0].lat);
                    const lng = parseFloat(results[0].lon);
                    mapRef.current.setView([lat, lng], 19);
                    onAddressPinRef.current?.({
                        latitude: Number(lat.toFixed(6)),
                        longitude: Number(lng.toFixed(6)),
                    });
                    setStatusNote("Centered on address. Tap corners of your lawn to measure.");
                } else {
                    setStatusNote("Address not found on map. Try adding city & state, or use GPS.");
                }
            }
        } catch {
            setStatusNote("Could not look up address right now. You can pan manually or use GPS.");
        } finally {
            setLocating(false);
        }
    };

    const handleUseMyLocation = () => {
        if (!navigator.geolocation || !mapRef.current) {
            setStatusNote("Geolocation is not supported in this browser.");
            return;
        }
        setLocating(true);
        setStatusNote(null);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                mapRef.current?.setView([latitude, longitude], 19);
                onAddressPinRef.current?.({
                    latitude: Number(latitude.toFixed(6)),
                    longitude: Number(longitude.toFixed(6)),
                });
                setStatusNote("Centered on your location. Tap corners of your lawn to trace it.");
                setLocating(false);
            },
            () => {
                setStatusNote("Location permission denied. Pan the map or click Find Address.");
                setLocating(false);
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    };

    const measuredSqft = points.length >= 3 ? calculatePolygonSqft(points) : 0;
    const acres = measuredSqft > 0 ? (measuredSqft / 43560).toFixed(2) : null;

    return (
        <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleLocateAddress}
                        disabled={locating || !mapReady}
                        className="h-8 text-xs gap-1.5"
                    >
                        {locating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <MapPin className="h-3.5 w-3.5" />
                        )}
                        Find Address
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleUseMyLocation}
                        disabled={locating || !mapReady}
                        className="h-8 text-xs gap-1.5"
                    >
                        <Crosshair className="h-3.5 w-3.5" /> My Location
                    </Button>
                </div>

                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSatellite((s) => !s)}
                    disabled={!mapReady}
                    className="h-8 text-xs gap-1.5"
                >
                    <Layers className="h-3.5 w-3.5" />
                    {satellite ? "Street View" : "Satellite"}
                </Button>
            </div>

            <div className="relative w-full h-[260px] sm:h-[300px] rounded-lg overflow-hidden border bg-slate-100 dark:bg-slate-900">
                {loadFailed ? (
                    <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
                        Satellite map unavailable offline. Use the yard size buttons above instead.
                    </div>
                ) : (
                    !mapReady && (
                        <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm z-10 text-sm text-muted-foreground">
                            Loading satellite map...
                        </div>
                    )
                )}
                <div ref={containerRef} className="w-full h-full z-0 cursor-crosshair" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Ruler className="h-3.5 w-3.5 text-primary shrink-0" />
                    {measuredSqft > 0 ? (
                        <span className="font-semibold text-foreground">
                            {measuredSqft.toLocaleString()} sq ft{" "}
                            <span className="font-normal text-muted-foreground">
                                ({acres} acres · {tierFromSqft(measuredSqft).toUpperCase()} yard)
                            </span>
                        </span>
                    ) : (
                        <span>
                            {points.length === 0
                                ? "Tap 3+ corners around your yard to trace & estimate area."
                                : `${points.length} point${points.length > 1 ? "s" : ""} placed — tap ${
                                      3 - points.length
                                  } more to complete outline.`}
                        </span>
                    )}
                </div>

                {points.length > 0 && (
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setPoints((prev) => prev.slice(0, -1))}
                            className="h-7 px-2 text-xs gap-1"
                        >
                            <RotateCcw className="h-3 w-3" /> Undo
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setPoints([])}
                            className="h-7 px-2 text-xs gap-1 text-destructive hover:text-destructive"
                        >
                            <Trash2 className="h-3 w-3" /> Clear
                        </Button>
                    </div>
                )}
            </div>

            {statusNote && <p className="text-xs text-muted-foreground">{statusNote}</p>}
        </div>
    );
}
