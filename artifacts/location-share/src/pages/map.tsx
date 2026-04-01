import { useState, useEffect, useRef, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Settings, UserPlus, MapPin, Wifi, WifiOff } from "lucide-react";
import { useLocation } from "wouter";
import {
  useGetGroupLocations,
  getGetGroupLocationsQueryKey,
  useUpdateLocation,
  useGetMe,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { countryCodeToFlag, getOrCreateDeviceId, getStoredGroupId, getStoredUserId } from "@/lib/utils";

function createMemberIcon(color: string, initials: string) {
  return L.divIcon({
    className: "",
    html: `<div class="member-pin" style="width:40px;height:40px;background-color:${color};display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,0.3);font-weight:700;color:white;font-size:14px;font-family:Inter,sans-serif;">${initials}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -24],
  });
}

function FitBounds({ locations }: { locations: Array<{ latitude: number | null; longitude: number | null }> }) {
  const map = useMap();
  useEffect(() => {
    const valid = locations.filter((l) => l.latitude != null && l.longitude != null) as Array<{ latitude: number; longitude: number }>;
    if (valid.length === 0) return;
    if (valid.length === 1) {
      map.setView([valid[0].latitude, valid[0].longitude], 14);
      return;
    }
    const bounds = L.latLngBounds(valid.map((l) => [l.latitude, l.longitude]));
    map.fitBounds(bounds, { padding: [60, 60] });
  }, [map, locations]);
  return null;
}

export default function MapPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const deviceId = getOrCreateDeviceId();
  const groupId = getStoredGroupId();
  const userId = getStoredUserId();
  const [showPanel, setShowPanel] = useState(true);
  const panelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [locationGranted, setLocationGranted] = useState<boolean | null>(null);
  const updateLocationMutation = useUpdateLocation();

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

  const startPanelTimer = useCallback(() => {
    if (panelTimerRef.current) clearTimeout(panelTimerRef.current);
    panelTimerRef.current = setTimeout(() => {
      setShowPanel(false);
    }, 5000);
  }, []);

  const handleShowPanel = useCallback(() => {
    setShowPanel(true);
    startPanelTimer();
  }, [startPanelTimer]);

  useEffect(() => {
    startPanelTimer();
    return () => {
      if (panelTimerRef.current) clearTimeout(panelTimerRef.current);
    };
  }, [startPanelTimer]);

  useEffect(() => {
    if (!groupId || !userId) return;

    const sendLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocationGranted(true);
          updateLocationMutation.mutate(
            {
              data: {
                userId,
                groupId,
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
              },
            },
            {
              onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: getGetGroupLocationsQueryKey(groupId) });
              },
            }
          );
        },
        () => {
          setLocationGranted(false);
        }
      );
    };

    sendLocation();
    const interval = setInterval(sendLocation, 30000);
    return () => clearInterval(interval);
  }, [groupId, userId, queryClient]);

  if (!groupId) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center space-y-4 p-8">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
            <MapPin className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-xl font-semibold text-foreground">No group yet</h2>
          <p className="text-muted-foreground text-sm">Join or create a group to see your people on the map</p>
          <button
            data-testid="button-go-join"
            onClick={() => setLocation("/join")}
            className="px-6 py-3 bg-primary text-primary-foreground rounded-xl font-medium text-sm hover:opacity-90 transition-opacity"
          >
            Get started
          </button>
        </div>
      </div>
    );
  }

  const validLocations = (memberLocations ?? []).filter(
    (m) => m.latitude != null && m.longitude != null
  );

  return (
    <div className="h-screen w-full relative overflow-hidden" onClick={handleShowPanel}>
      <MapContainer
        center={[20, 0]}
        zoom={3}
        className="h-full w-full"
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <FitBounds locations={validLocations} />
        {(memberLocations ?? []).map((member) => {
          if (member.latitude == null || member.longitude == null) return null;
          const initials = member.name
            .split(" ")
            .map((w) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return (
            <Marker
              key={member.userId}
              position={[member.latitude, member.longitude]}
              icon={createMemberIcon(member.avatarColor, initials)}
            >
              <Popup>
                <div className="text-sm font-semibold">{member.name}</div>
                {member.city && <div className="text-xs text-gray-500">{member.city}</div>}
                {member.country && (
                  <div className="text-xs text-gray-500">
                    {countryCodeToFlag(member.countryCode)} {member.country}
                  </div>
                )}
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Floating ghost overlay panel */}
      <AnimatePresence>
        {showPanel && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            data-testid="panel-member-list"
            className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-32px)] max-w-sm"
            style={{
              background: "rgba(255,255,255,0.75)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              borderRadius: "20px",
              border: "1px solid rgba(255,255,255,0.5)",
              boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
              padding: "16px",
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">
                  {memberLocations?.length ?? 0} {(memberLocations?.length ?? 0) === 1 ? "person" : "people"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {locationGranted === false && (
                  <WifiOff className="w-3.5 h-3.5 text-destructive" />
                )}
                {locationGranted === true && (
                  <Wifi className="w-3.5 h-3.5 text-green-500" />
                )}
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-8 bg-black/5 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {(memberLocations ?? []).map((member) => {
                  const flag = countryCodeToFlag(member.countryCode);
                  const initials = member.name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <div
                      key={member.userId}
                      data-testid={`member-item-${member.userId}`}
                      className="flex items-center gap-3"
                    >
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                        style={{ backgroundColor: member.avatarColor }}
                      >
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-foreground truncate block">
                          {member.name}
                          {member.userId === userId && " (you)"}
                        </span>
                        {member.city && (
                          <span className="text-xs text-muted-foreground">{member.city}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {flag && <span className="text-base">{flag}</span>}
                        <div
                          className={`w-2 h-2 rounded-full ${member.isOnline ? "bg-green-400" : "bg-gray-300"}`}
                        />
                      </div>
                    </div>
                  );
                })}
                {(memberLocations ?? []).length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-1">
                    No members yet — share your invite code!
                  </p>
                )}
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-black/5 flex gap-2">
              <button
                data-testid="button-invite"
                onClick={(e) => { e.stopPropagation(); setLocation("/settings"); }}
                className="flex-1 flex items-center justify-center gap-2 py-2 px-3 bg-primary text-primary-foreground rounded-xl text-xs font-medium hover:opacity-90 transition-opacity"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Invite
              </button>
              <button
                data-testid="button-settings"
                onClick={(e) => { e.stopPropagation(); setLocation("/settings"); }}
                className="w-9 h-9 flex items-center justify-center bg-black/5 rounded-xl hover:bg-black/10 transition-colors"
              >
                <Settings className="w-4 h-4 text-foreground" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tap hint when panel is hidden */}
      <AnimatePresence>
        {!showPanel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1000]"
          >
            <div
              style={{
                background: "rgba(255,255,255,0.80)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.5)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.10)",
                padding: "8px 18px",
              }}
            >
              <span className="text-xs font-medium text-foreground/70">Tap to see your group</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
