import { useState, useEffect, useRef, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { Settings, UserPlus, Navigation2, ChevronUp, ZoomIn, ZoomOut, MapPin, X } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  useGetGroupLocations,
  getGetGroupLocationsQueryKey,
  useUpdateLocation,
  useGetMe,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { countryCodeToFlag, getOrCreateDeviceId, getStoredGroupId, getStoredUserId } from "@/lib/utils";
import MemoryCloud from "@/components/MemoryCloud";
import QuickMessageSheet from "@/components/QuickMessageSheet";

function createMemberIcon(color: string, initials: string, avatarUrl?: string | null) {
  const inner = avatarUrl
    ? `<img src="${avatarUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;" />`
    : initials;
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width:44px;height:44px;
        background-color:${color};
        display:flex;align-items:center;justify-content:center;
        border-radius:50%;
        border:3px solid white;
        box-shadow:0 3px 12px rgba(0,0,0,0.35);
        font-weight:800;color:white;
        font-size:15px;font-family:Inter,sans-serif;
        position:relative;
        overflow:hidden;
      ">${inner}<div style="
        position:absolute;bottom:-2px;right:-2px;
        width:12px;height:12px;
        background:#22c55e;border-radius:50%;
        border:2px solid white;
        z-index:2;
      "></div></div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -26],
  });
}

function FitBounds({ locations }: { locations: Array<{ latitude: number | null; longitude: number | null }> }) {
  const map = useMap();
  const fittedRef = useRef(false);
  useEffect(() => {
    if (fittedRef.current) return;
    const valid = locations.filter((l) => l.latitude != null && l.longitude != null) as Array<{ latitude: number; longitude: number }>;
    if (valid.length === 0) return;
    fittedRef.current = true;
    if (valid.length === 1) {
      map.setView([valid[0].latitude, valid[0].longitude], 13);
      return;
    }
    const bounds = L.latLngBounds(valid.map((l) => [l.latitude, l.longitude]));
    map.fitBounds(bounds, { padding: [80, 80] });
  }, [map, locations]);
  return null;
}

function ZoomButtons() {
  const map = useMap();
  return (
    <div
      className="leaflet-top leaflet-right"
      style={{ pointerEvents: "auto", zIndex: 1000 }}
    >
      <div className="flex flex-col gap-1.5 mt-16 mr-0">
        <button
          data-testid="button-zoom-in"
          onClick={() => map.zoomIn()}
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{
            background: "rgba(255,255,255,0.90)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.12)",
            border: "1px solid rgba(255,255,255,0.7)",
          }}
        >
          <ZoomIn className="w-5 h-5 text-gray-700" />
        </button>
        <button
          data-testid="button-zoom-out"
          onClick={() => map.zoomOut()}
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{
            background: "rgba(255,255,255,0.90)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.12)",
            border: "1px solid rgba(255,255,255,0.7)",
          }}
        >
          <ZoomOut className="w-5 h-5 text-gray-700" />
        </button>
      </div>
    </div>
  );
}

export default function MapPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const deviceId = getOrCreateDeviceId();
  const groupId = getStoredGroupId();
  const userId = getStoredUserId();
  const [showPanel, setShowPanel] = useState(true);
  const panelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [locationSharing, setLocationSharing] = useState<"idle" | "active" | "denied">("idle");
  const [permissionStatus, setPermissionStatus] = useState<"checking" | "prompt" | "granted" | "denied">("checking");
  const [wavingTo, setWavingTo] = useState<number | null>(null);
  const seenWaveIdsRef = useRef<Set<number>>(new Set());
  type MessageTarget = { userId: number; name: string; avatarColor: string; avatarUrl?: string | null } | null;
  const [messageTarget, setMessageTarget] = useState<MessageTarget>(null);
  const seenMessageIdsRef = useRef<Set<number>>(new Set());
  const updateLocationMutation = useUpdateLocation();

  type HistoryPoint = { id: number; latitude: number; longitude: number; city: string | null; recordedAt: string };
  const [trailUserId, setTrailUserId] = useState<number | null>(null);
  const [trailPoints, setTrailPoints] = useState<HistoryPoint[]>([]);
  const [trailLoading, setTrailLoading] = useState(false);
  const [trailUserName, setTrailUserName] = useState("");
  const [trailColor, setTrailColor] = useState("#4F46E5");

  const { data: currentUser } = useGetMe(
    { deviceId },
    { query: { queryKey: getGetMeQueryKey({ deviceId }) } }
  );

  const { data: memberLocations, isLoading } = useGetGroupLocations(
    groupId ?? 0,
    {
      query: {
        enabled: !!groupId,
        queryKey: getGetGroupLocationsQueryKey(groupId ?? 0),
        refetchInterval: 5000,
      },
    }
  );

  const resetPanelTimer = useCallback(() => {
    if (panelTimerRef.current) clearTimeout(panelTimerRef.current);
    panelTimerRef.current = setTimeout(() => setShowPanel(false), 5000);
  }, []);

  const revealPanel = useCallback(() => {
    setShowPanel(true);
    resetPanelTimer();
  }, [resetPanelTimer]);

  useEffect(() => {
    resetPanelTimer();
    return () => { if (panelTimerRef.current) clearTimeout(panelTimerRef.current); };
  }, [resetPanelTimer]);

  // Check geolocation permission status on mount
  useEffect(() => {
    if (!groupId) return;
    if (!navigator.geolocation) {
      setPermissionStatus("denied");
      return;
    }
    if (navigator.permissions) {
      navigator.permissions.query({ name: "geolocation" }).then((result) => {
        setPermissionStatus(result.state as "prompt" | "granted" | "denied");
        result.onchange = () => {
          setPermissionStatus(result.state as "prompt" | "granted" | "denied");
        };
      }).catch(() => {
        setPermissionStatus("prompt");
      });
    } else {
      setPermissionStatus("prompt");
    }
  }, [groupId]);

  const requestLocationPermission = () => {
    navigator.geolocation.getCurrentPosition(
      () => setPermissionStatus("granted"),
      () => setPermissionStatus("denied"),
      { timeout: 10000 }
    );
  };

  // Location sharing (only when permission granted)
  useEffect(() => {
    if (!groupId || !userId || permissionStatus !== "granted") return;
    const sendLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocationSharing("active");
          updateLocationMutation.mutate(
            { data: { userId, groupId, latitude: pos.coords.latitude, longitude: pos.coords.longitude } },
            { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetGroupLocationsQueryKey(groupId) }) }
          );
        },
        () => setLocationSharing("denied")
      );
    };
    sendLocation();
    const interval = setInterval(sendLocation, 10 * 60 * 1000); // every 10 minutes
    return () => clearInterval(interval);
  }, [groupId, userId, permissionStatus, queryClient]);

  // Register service worker + subscribe to push notifications
  useEffect(() => {
    if (!userId || !groupId) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

    const VAPID_PUBLIC_KEY = "BF5GvxSQCBl2cCLSH6ZATp_5fpij_fYjEEkzsp2e6VBwnv7lfJcueVP-pFQLHSxSte7xmPTNgmEZajBnt2nOL6U";

    function urlBase64ToUint8Array(base64String: string) {
      const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
      const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
      return outputArray;
    }

    (async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") return;
        const existing = await reg.pushManager.getSubscription();
        const sub = existing ?? await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, subscription: sub.toJSON() }),
        });
      } catch {
        // push not supported / blocked — silent
      }
    })();
  }, [userId, groupId]);

  // Poll for incoming waves
  useEffect(() => {
    if (!userId) return;
    const checkWaves = async () => {
      try {
        const res = await fetch(`/api/waves/incoming/${userId}`);
        if (!res.ok) return;
        const waves: Array<{ id: number; fromUserId: number; fromName: string; createdAt: string }> = await res.json();
        for (const wave of waves) {
          if (!seenWaveIdsRef.current.has(wave.id)) {
            seenWaveIdsRef.current.add(wave.id);
            toast(`👋 ${wave.fromName} says hi!`, {
              duration: 5000,
              style: {
                background: "rgba(255,255,255,0.92)",
                backdropFilter: "blur(16px)",
                border: "1px solid rgba(0,0,0,0.08)",
                borderRadius: "16px",
                fontWeight: "600",
                fontSize: "15px",
                color: "#111",
                boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
              },
            });
            revealPanel();
          }
        }
      } catch {
        // silent
      }
    };
    checkWaves();
    const interval = setInterval(checkWaves, 5000);
    return () => clearInterval(interval);
  }, [userId, revealPanel]);

  // Poll for incoming targeted messages
  useEffect(() => {
    if (!userId) return;
    const checkMessages = async () => {
      try {
        const res = await fetch(`/api/messages/incoming/${userId}`);
        if (!res.ok) return;
        const msgs: Array<{ id: number; from_name: string; content: string }> = await res.json();
        for (const msg of msgs) {
          if (!seenMessageIdsRef.current.has(msg.id)) {
            seenMessageIdsRef.current.add(msg.id);
            toast(`💬 ${msg.from_name}: ${msg.content}`, {
              duration: 6000,
              style: {
                background: "rgba(255,255,255,0.95)",
                backdropFilter: "blur(16px)",
                border: "1px solid rgba(0,0,0,0.08)",
                borderRadius: "16px",
                fontWeight: "600",
                fontSize: "15px",
                color: "#111",
                boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
              },
            });
            revealPanel();
          }
        }
      } catch {
        // silent
      }
    };
    checkMessages();
    const interval = setInterval(checkMessages, 5000);
    return () => clearInterval(interval);
  }, [userId, revealPanel]);

  const sendWave = async (toUserId: number, toName: string) => {
    if (!userId || !groupId || wavingTo === toUserId) return;
    setWavingTo(toUserId);
    try {
      await fetch("/api/waves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromUserId: userId, toUserId, groupId }),
      });
      toast(`👋 Said hi to ${toName}!`, {
        duration: 3000,
        style: {
          background: "rgba(79,70,229,0.95)",
          borderRadius: "16px",
          fontWeight: "600",
          fontSize: "15px",
          color: "#fff",
          boxShadow: "0 8px 32px rgba(79,70,229,0.35)",
        },
      });
    } catch {
      // silent
    } finally {
      setTimeout(() => setWavingTo(null), 3000);
    }
  };

  const loadTrail = async (member: { userId: number; name: string; avatarColor: string }) => {
    if (!groupId) return;
    if (trailUserId === member.userId) {
      setTrailUserId(null);
      setTrailPoints([]);
      return;
    }
    setTrailLoading(true);
    setTrailUserId(member.userId);
    setTrailUserName(member.name);
    setTrailColor(member.avatarColor);
    try {
      const today = new Date().toISOString().split("T")[0];
      const res = await fetch(`/api/locations/history/${groupId}/${member.userId}?date=${today}`);
      if (res.ok) {
        const data = await res.json();
        setTrailPoints(data);
      }
    } catch {
      // silent
    } finally {
      setTrailLoading(false);
    }
  };

  if (!groupId) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-background px-8 gap-6">
        <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center">
          <Navigation2 className="w-10 h-10 text-primary" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold text-foreground mb-2">No group yet</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">Join a group to see where your family is on the map</p>
        </div>
        <button
          data-testid="button-go-join"
          onClick={() => setLocation("/join")}
          className="w-full max-w-xs px-6 py-4 bg-primary text-primary-foreground rounded-2xl font-semibold text-base hover:opacity-90 active:scale-95 transition-all"
        >
          Get started
        </button>
      </div>
    );
  }

  // Permission prompt screen
  if (permissionStatus === "prompt" || permissionStatus === "checking") {
    return (
      <div className="h-screen w-full flex flex-col bg-background">
        {/* Top gradient */}
        <div className="flex-1 flex flex-col items-center justify-center px-8 gap-0">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, type: "spring" }}
            className="mb-8"
          >
            <div
              className="w-28 h-28 rounded-3xl flex items-center justify-center"
              style={{
                background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
                boxShadow: "0 20px 60px rgba(79,70,229,0.35)",
              }}
            >
              <svg viewBox="0 0 24 24" className="w-14 h-14 fill-white" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
              </svg>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-center mb-8"
          >
            <h1 className="text-2xl font-bold text-foreground mb-3">Allow Location Access</h1>
            <p className="text-muted-foreground leading-relaxed">
              Family Location needs access to your GPS so your family can see where you are on the map.
            </p>
          </motion.div>

          {/* Reasons list */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="w-full max-w-xs space-y-3 mb-10"
          >
            {[
              { icon: "📍", title: "Share your location", desc: "Family sees where you are" },
              { icon: "🔒", title: "Private & secure", desc: "Only visible to your group" },
              { icon: "🔋", title: "Battery friendly", desc: "Updates every 10 minutes" },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-center gap-4 p-4 rounded-2xl"
                style={{ background: "rgba(79,70,229,0.06)", border: "1px solid rgba(79,70,229,0.08)" }}
              >
                <span className="text-2xl">{item.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="w-full max-w-xs space-y-3"
          >
            <button
              data-testid="button-allow-location"
              onClick={requestLocationPermission}
              className="w-full py-4 rounded-2xl font-bold text-white text-base active:scale-95 transition-all"
              style={{
                background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
                boxShadow: "0 8px 24px rgba(79,70,229,0.4)",
              }}
            >
              Allow Location Access
            </button>
            <button
              onClick={() => setLocation("/settings")}
              className="w-full py-3 text-sm text-muted-foreground font-medium"
            >
              Not now
            </button>
          </motion.div>
        </div>

        <p className="text-center text-xs text-muted-foreground pb-8 px-8">
          Your location is only shared with people in your group and updated every 10 minutes.
        </p>
      </div>
    );
  }

  // Permission denied screen
  if (permissionStatus === "denied") {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-background px-8 gap-6">
        <div
          className="w-24 h-24 rounded-3xl flex items-center justify-center"
          style={{ background: "rgba(239,68,68,0.1)" }}
        >
          <svg viewBox="0 0 24 24" className="w-12 h-12" xmlns="http://www.w3.org/2000/svg">
            <path fill="#ef4444" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" opacity="0.4"/>
            <line x1="2" y1="2" x2="22" y2="22" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round"/>
          </svg>
        </div>

        <div className="text-center">
          <h2 className="text-xl font-bold text-foreground mb-2">Location Access Blocked</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            You've blocked location access. To use Family Location, please enable it in your browser settings.
          </p>
        </div>

        {/* Browser instructions */}
        <div
          className="w-full max-w-xs rounded-2xl p-5 space-y-3"
          style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.06)" }}
        >
          <p className="text-xs font-bold text-foreground uppercase tracking-wide">How to enable</p>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>🔒 Tap the <strong>lock icon</strong> in your browser's address bar</p>
            <p>📍 Find <strong>Location</strong> and set it to <strong>Allow</strong></p>
            <p>🔄 Then reload this page</p>
          </div>
        </div>

        <button
          onClick={() => window.location.reload()}
          className="w-full max-w-xs py-4 bg-primary text-primary-foreground rounded-2xl font-bold text-base active:scale-95 transition-all"
        >
          I've enabled it — Reload
        </button>
        <button
          onClick={() => setLocation("/settings")}
          className="text-sm text-muted-foreground"
        >
          Go to settings
        </button>
      </div>
    );
  }

  const validLocations = (memberLocations ?? []).filter((m) => m.latitude != null && m.longitude != null);
  const onlineCount = (memberLocations ?? []).filter((m) => m.isOnline).length;

  return (
    <div className="h-screen w-full relative overflow-hidden select-none" onClick={revealPanel}>
      {/* Map */}
      <MapContainer
        center={[20, 0]}
        zoom={3}
        className="h-full w-full"
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
        />
        <FitBounds locations={validLocations} />
        <ZoomButtons />

        {/* Day trail polyline */}
        {trailPoints.length > 1 && (
          <Polyline
            positions={trailPoints.map(p => [p.latitude, p.longitude])}
            pathOptions={{ color: trailColor, weight: 3, opacity: 0.75, dashArray: "6 4" }}
          />
        )}
        {trailPoints.map((p, i) => (
          <CircleMarker
            key={p.id}
            center={[p.latitude, p.longitude]}
            radius={i === trailPoints.length - 1 ? 7 : 4}
            pathOptions={{
              color: trailColor,
              fillColor: i === trailPoints.length - 1 ? trailColor : "#fff",
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Popup>
              <div className="text-xs font-semibold">{p.city ?? "Unknown location"}</div>
              <div className="text-xs text-gray-500">{new Date(p.recordedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
            </Popup>
          </CircleMarker>
        ))}

        {(memberLocations ?? []).map((member) => {
          if (member.latitude == null || member.longitude == null) return null;
          const initials = member.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
          return (
            <Marker
              key={member.userId}
              position={[member.latitude, member.longitude]}
              icon={createMemberIcon(member.avatarColor, initials, member.avatarUrl)}
            >
              <Popup className="rounded-2xl">
                <div className="font-bold text-sm">{member.name}</div>
                {member.city && <div className="text-xs text-gray-500 mt-0.5">{member.city}</div>}
                {member.country && (
                  <div className="text-xs text-gray-500 mt-0.5">
                    {countryCodeToFlag(member.countryCode)} {member.country}
                  </div>
                )}
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Settings button — top right */}
      <div
        className="absolute top-4 right-4 z-[1000]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          data-testid="button-settings"
          onClick={() => setLocation("/settings")}
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{
            background: "rgba(255,255,255,0.90)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.12)",
            border: "1px solid rgba(255,255,255,0.7)",
          }}
        >
          <Settings className="w-5 h-5 text-gray-700" />
        </button>
      </div>

      {/* Trail active banner */}
      <AnimatePresence>
        {trailUserId && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 z-[1000]"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-semibold"
              style={{
                background: "rgba(255,255,255,0.92)",
                backdropFilter: "blur(14px)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
                border: `1.5px solid ${trailColor}55`,
                color: trailColor,
              }}
            >
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: trailColor }} />
              {trailLoading ? "Loading trail…" : `${trailUserName}'s trail today · ${trailPoints.length} stops`}
              <button
                onClick={() => { setTrailUserId(null); setTrailPoints([]); }}
                className="ml-1 opacity-60 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" style={{ color: trailColor }} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Location sharing status */}
      {locationSharing !== "idle" && (
        <div className="absolute top-4 left-4 z-[1000]">
          <div
            className="px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-medium"
            style={{
              background: "rgba(255,255,255,0.85)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              boxShadow: "0 2px 12px rgba(0,0,0,0.12)",
              border: "1px solid rgba(255,255,255,0.6)",
            }}
          >
            <div className={`w-2 h-2 rounded-full ${locationSharing === "active" ? "bg-green-400 animate-pulse" : "bg-red-400"}`} />
            <span className={locationSharing === "active" ? "text-green-700" : "text-red-600"}>
              {locationSharing === "active" ? "Sharing" : "Location off"}
            </span>
          </div>
        </div>
      )}

      {/* Ghost bottom panel */}
      <AnimatePresence>
        {showPanel && (
          <motion.div
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 60 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            data-testid="panel-member-list"
            className="absolute bottom-0 left-0 right-0 z-[1000]"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "rgba(255,255,255,0.78)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              borderTopLeftRadius: "28px",
              borderTopRightRadius: "28px",
              border: "1px solid rgba(255,255,255,0.6)",
              borderBottom: "none",
              boxShadow: "0 -8px 32px rgba(0,0,0,0.10)",
              paddingBottom: "env(safe-area-inset-bottom, 16px)",
            }}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-black/15 rounded-full" />
            </div>

            <div className="px-5 pb-4">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-gray-900">Your group</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {onlineCount} active now · updates every 5s
                  </p>
                </div>
                <button
                  data-testid="button-invite"
                  onClick={() => setLocation("/settings")}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-primary"
                  style={{ background: "rgba(79,70,229,0.1)" }}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Invite
                </button>
              </div>

              {/* Member list — real members only */}
              <div className="space-y-2.5 max-h-[220px] overflow-y-auto">
                {(memberLocations ?? []).map((member) => {
                  const flag = countryCodeToFlag(member.countryCode);
                  const initials = member.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                  const isMe = member.userId === userId;
                  const isSendingWave = wavingTo === member.userId;

                  return (
                    <div
                      key={member.userId}
                      data-testid={`member-item-${member.userId}`}
                      className="flex items-center gap-3"
                    >
                      {/* Avatar */}
                      <div className="relative flex-shrink-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold text-sm overflow-hidden"
                          style={{ backgroundColor: member.avatarColor }}
                        >
                          {member.avatarUrl ? (
                            <img src={member.avatarUrl} alt={member.name} className="w-full h-full object-cover" />
                          ) : initials}
                        </div>
                        <div
                          className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${member.isOnline ? "bg-green-400" : "bg-gray-300"}`}
                        />
                      </div>

                      {/* Name + location */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-gray-900 truncate">
                            {member.name}
                          </span>
                          {isMe && (
                            <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded-full flex-shrink-0">
                              you
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          {flag && <span className="text-sm leading-none">{flag}</span>}
                          <span className="text-xs text-gray-500 truncate">
                            {member.city
                              ? `${member.city}${member.country ? `, ${member.country}` : ""}`
                              : member.country ?? (member.isOnline ? "Location unknown" : "Offline")}
                          </span>
                        </div>
                      </div>

                      {/* Buttons */}
                      {!isMe ? (
                        <div className="flex flex-col gap-1.5 flex-shrink-0">
                          <button
                            data-testid={`button-wave-${member.userId}`}
                            onClick={() => sendWave(member.userId, member.name)}
                            disabled={isSendingWave}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all active:scale-90 disabled:opacity-60"
                            style={{
                              background: isSendingWave ? "rgba(79,70,229,0.18)" : "rgba(79,70,229,0.10)",
                              color: "#4F46E5",
                            }}
                          >
                            <span style={{ display: "inline-block", transform: isSendingWave ? "rotate(-20deg)" : "none", transition: "transform 0.3s ease", fontSize: "12px" }}>👋</span>
                            {isSendingWave ? "Sent!" : "Say Hi"}
                          </button>
                          <button
                            onClick={() => setMessageTarget({ userId: member.userId, name: member.name, avatarColor: member.avatarColor, avatarUrl: member.avatarUrl })}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all active:scale-90"
                            style={{ background: "rgba(236,72,153,0.10)", color: "#db2777" }}
                          >
                            <span style={{ fontSize: "12px" }}>💬</span>
                            Message
                          </button>
                          <button
                            onClick={() => loadTrail(member)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all active:scale-90"
                            style={{
                              background: trailUserId === member.userId ? `${member.avatarColor}22` : "rgba(0,0,0,0.06)",
                              color: trailUserId === member.userId ? member.avatarColor : "#6b7280",
                            }}
                          >
                            <MapPin className="w-3 h-3" />
                            {trailLoading && trailUserId === member.userId ? "…" : trailUserId === member.userId ? "Hide" : "Trail"}
                          </button>
                        </div>
                      ) : (
                        member.latitude != null ? (
                          <Navigation2
                            className="flex-shrink-0 w-4 h-4 text-primary"
                            style={{ fill: "rgba(79,70,229,0.15)" }}
                          />
                        ) : (
                          <div className="w-4 h-4 flex-shrink-0" />
                        )
                      )}
                    </div>
                  );
                })}

                {(memberLocations ?? []).length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500">No one here yet</p>
                    <p className="text-xs text-gray-400 mt-1">Share the invite code from Settings</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Memory Cloud */}
      <MemoryCloud
        userId={userId}
        groupId={groupId}
        userName={currentUser?.name ?? ""}
      />

      {/* Quick message sheet for group members */}
      {userId && groupId && (
        <QuickMessageSheet
          isOpen={!!messageTarget}
          onClose={() => setMessageTarget(null)}
          recipientName={messageTarget?.name ?? ""}
          recipientColor={messageTarget?.avatarColor}
          recipientAvatarUrl={messageTarget?.avatarUrl}
          onSend={async (msg) => {
            await fetch("/api/messages", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fromUserId: userId,
                groupId,
                content: msg,
                toUserId: messageTarget?.userId,
              }),
            });
          }}
        />
      )}

      {/* Reveal pill when panel is hidden */}
      <AnimatePresence>
        {!showPanel && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.25 }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1000]"
          >
            <div
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl cursor-pointer active:scale-95 transition-transform"
              style={{
                background: "rgba(255,255,255,0.85)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.10)",
                border: "1px solid rgba(255,255,255,0.6)",
              }}
            >
              <div className="flex -space-x-2">
                {(memberLocations ?? []).slice(0, 3).map((m) => {
                  const initials = m.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                  return (
                    <div
                      key={m.userId}
                      className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-white font-bold text-[9px]"
                      style={{ backgroundColor: m.avatarColor }}
                    >
                      {initials}
                    </div>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-gray-700">
                {(memberLocations ?? []).length} {(memberLocations ?? []).length === 1 ? "person" : "people"} tracked
              </span>
              <ChevronUp className="w-3.5 h-3.5 text-gray-500" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
