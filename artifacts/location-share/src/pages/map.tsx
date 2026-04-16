import { useState, useEffect, useRef, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { Settings, UserPlus, Navigation2, ChevronUp, ZoomIn, ZoomOut, Copy, Check, X, Mail, Share2 } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import HeavenStrip from "@/components/HeavenStrip";
import {
  useGetGroupLocations,
  getGetGroupLocationsQueryKey,
  useUpdateLocation,
  useGetMe,
  getGetMeQueryKey,
  useGetGroup,
  getGetGroupQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { countryCodeToFlag, getOrCreateDeviceId, getStoredGroupId, getStoredUserId } from "@/lib/utils";

function createMemberIcon(color: string, initials: string) {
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
      ">${initials}<div style="
        position:absolute;bottom:-2px;right:-2px;
        width:12px;height:12px;
        background:#22c55e;border-radius:50%;
        border:2px solid white;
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
    <div className="leaflet-top leaflet-right" style={{ pointerEvents: "auto", zIndex: 1000 }}>
      <div className="flex flex-col gap-1.5 mt-16 mr-0">
        <button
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

function InviteSheet({
  group,
  onClose,
}: {
  group: { name: string; inviteCode: string } | undefined | null;
  onClose: () => void;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const getJoinUrl = () => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    return `${window.location.origin}${base}/join?code=${group?.inviteCode ?? ""}`;
  };

  const getWhatsAppUrl = () => {
    if (!group?.inviteCode) return "#";
    const msg = `Join my family location group "${group.name}"!\n\nTap to join: ${getJoinUrl()}\n\nOr enter code: *${group.inviteCode}*`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const getEmailUrl = () => {
    if (!group?.inviteCode) return "#";
    const subject = `Join my Family Location group — ${group.name}`;
    const body = `Hi!\n\nJoin my group "${group.name}" by tapping this link:\n${getJoinUrl()}\n\nOr open the app and enter invite code: ${group.inviteCode}\n\nSee you on the map!`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleCopyCode = () => {
    if (!group?.inviteCode) return;
    navigator.clipboard.writeText(group.inviteCode).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getJoinUrl()).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const getEmailMessage = () =>
    `Hi!\n\nJoin my family location group "${group?.name ?? "my group"}".\n\nTap this link to join:\n${getJoinUrl()}\n\nOr open the app and enter invite code: ${group?.inviteCode ?? ""}\n\nSee you on the map!`;

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(getEmailMessage()).then(() => {
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    });
  };

  const handleNativeShare = async () => {
    if (!group?.inviteCode) return;
    try {
      await navigator.share({
        title: "Family Location",
        text: `Join my group "${group.name}"! Code: ${group.inviteCode}`,
        url: getJoinUrl(),
      });
    } catch { /* dismissed */ }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[2000]"
      style={{ background: "rgba(0,0,0,0.35)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="absolute bottom-0 left-0 right-0 rounded-t-3xl overflow-y-auto"
        style={{
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          paddingBottom: "env(safe-area-inset-bottom, 20px)",
          maxHeight: "90vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-black/15 rounded-full" />
        </div>

        <div className="px-5 pt-2 pb-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Invite to {group?.name ?? "your group"}</h2>
              <p className="text-sm text-gray-500 mt-0.5">Share your invite code or link</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/8 flex items-center justify-center"
            >
              <X className="w-4 h-4 text-gray-600" />
            </button>
          </div>

          {/* Invite code */}
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Invite code</p>
          <div className="bg-gray-50 rounded-2xl px-5 py-4 flex items-center justify-between mb-3 border border-gray-100">
            <span className="text-3xl font-black tracking-[0.3em] text-gray-900">
              {group?.inviteCode ?? "------"}
            </span>
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl font-semibold text-sm transition-all active:scale-95"
              style={{
                background: copiedCode ? "#22c55e" : "rgba(79,70,229,0.12)",
                color: copiedCode ? "#fff" : "#4F46E5",
              }}
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? "Copied!" : "Copy"}
            </button>
          </div>

          {/* Join link — always copyable fallback */}
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Or copy join link</p>
          <div className="bg-gray-50 rounded-2xl px-4 py-3 flex items-center gap-3 mb-5 border border-gray-100">
            <span className="flex-1 text-xs text-gray-500 truncate font-mono">{getJoinUrl()}</span>
            <button
              onClick={handleCopyLink}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl font-semibold text-sm transition-all active:scale-95"
              style={{
                background: copiedLink ? "#22c55e" : "rgba(79,70,229,0.12)",
                color: copiedLink ? "#fff" : "#4F46E5",
              }}
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? "Copied!" : "Copy"}
            </button>
          </div>

          {/* Email message — always works, copy & paste into any email */}
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Email invite message</p>
          <div className="bg-gray-50 rounded-2xl border border-gray-100 mb-3 overflow-hidden">
            <pre className="px-4 py-3 text-xs text-gray-600 whitespace-pre-wrap font-sans leading-relaxed">
              {getEmailMessage()}
            </pre>
            <div className="border-t border-gray-100 px-3 py-2 flex justify-end">
              <button
                onClick={handleCopyMessage}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-all active:scale-95"
                style={{
                  background: copiedMsg ? "#22c55e" : "#4F46E5",
                  color: "#fff",
                }}
              >
                {copiedMsg ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedMsg ? "Copied! Paste into email" : "Copy message"}
              </button>
            </div>
          </div>

          {/* Quick share */}
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Or send directly via</p>
          <div className="flex gap-3">
            <a
              href={getWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex flex-col items-center gap-2 py-4 rounded-2xl font-semibold text-sm no-underline active:scale-95 transition-all"
              style={{ background: "#25D366", color: "#fff" }}
            >
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              WhatsApp
            </a>
            <a
              href={getEmailUrl()}
              className="flex-1 flex flex-col items-center gap-2 py-4 rounded-2xl font-semibold text-sm no-underline active:scale-95 transition-all border-2 border-gray-100"
              style={{ background: "#f3f4f6", color: "#111827" }}
            >
              <Mail className="w-7 h-7 text-gray-600" />
              Email app
            </a>
            {"share" in navigator && (
              <button
                onClick={handleNativeShare}
                className="flex-1 flex flex-col items-center gap-2 py-4 rounded-2xl font-semibold text-sm active:scale-95 transition-all border-2 border-gray-100"
                style={{ background: "#f3f4f6", color: "#111827" }}
              >
                <Share2 className="w-7 h-7 text-gray-600" />
                More
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function MapPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const deviceId = getOrCreateDeviceId();
  const groupId = getStoredGroupId();
  const userId = getStoredUserId();
  const [showPanel, setShowPanel] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const panelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [locationSharing, setLocationSharing] = useState<"idle" | "active" | "denied">("idle");
  const [wavingTo, setWavingTo] = useState<number | null>(null);
  const seenWaveIdsRef = useRef<Set<number>>(new Set());
  const updateLocationMutation = useUpdateLocation();

  const { data: currentUser } = useGetMe(
    { deviceId },
    { query: { queryKey: getGetMeQueryKey({ deviceId }) } }
  );

  const { data: group } = useGetGroup(
    groupId ?? 0,
    { query: { enabled: !!groupId, queryKey: getGetGroupQueryKey(groupId ?? 0) } }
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

  useEffect(() => {
    if (!groupId || !userId) return;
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
    const interval = setInterval(sendLocation, 30000);
    return () => clearInterval(interval);
  }, [groupId, userId, queryClient]);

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
      } catch { /* silent */ }
    };
    checkWaves();
    const interval = setInterval(checkWaves, 5000);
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
    } catch { /* silent */ }
    finally { setTimeout(() => setWavingTo(null), 3000); }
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
          onClick={() => setLocation("/join")}
          className="w-full max-w-xs px-6 py-4 bg-primary text-primary-foreground rounded-2xl font-semibold text-base active:scale-95 transition-all"
        >
          Get started
        </button>
      </div>
    );
  }

  const validLocations = (memberLocations ?? []).filter((m) => m.latitude != null && m.longitude != null);
  const onlineCount = (memberLocations ?? []).filter((m) => m.isOnline).length;

  return (
    <div
      className="h-screen w-full relative overflow-hidden select-none"
      onClick={() => { if (!showInvite) revealPanel(); }}
    >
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
          attribution='&copy; OpenStreetMap contributors'
          maxZoom={19}
        />
        <FitBounds locations={validLocations} />
        <ZoomButtons />
        {(memberLocations ?? []).map((member) => {
          if (member.latitude == null || member.longitude == null) return null;
          const initials = member.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
          return (
            <Marker
              key={member.userId}
              position={[member.latitude, member.longitude]}
              icon={createMemberIcon(member.avatarColor, initials)}
            >
              <Popup>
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
      <div className="absolute top-4 right-4 z-[1000]" onClick={(e) => e.stopPropagation()}>
        <button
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

      {/* Invite button — top left, always visible */}
      <div className="absolute top-4 left-4 z-[1000]" onClick={(e) => e.stopPropagation()}>
        <button
          data-testid="button-invite"
          onClick={() => { setShowInvite(true); }}
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl font-semibold text-sm active:scale-95 transition-all"
          style={{
            background: "rgba(79,70,229,0.92)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            boxShadow: "0 2px 10px rgba(79,70,229,0.35)",
            color: "#fff",
          }}
        >
          <UserPlus className="w-4 h-4" />
          Invite
        </button>
      </div>

      {/* Heaven strip with memorial photos */}
      {groupId && userId && (
        <HeavenStrip
          groupId={groupId}
          userId={userId}
          userName={currentUser?.name ?? "Someone"}
        />
      )}

      {/* Location sharing dot */}
      {locationSharing === "active" && (
        <div className="absolute top-16 left-4 z-[1000]">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl"
            style={{ background: "rgba(255,255,255,0.80)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}>
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs font-medium text-green-700">Sharing</span>
          </div>
        </div>
      )}

      {/* Ghost bottom panel */}
      <AnimatePresence>
        {showPanel && !showInvite && (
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
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-black/15 rounded-full" />
            </div>
            <div className="px-5 pb-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-gray-900">{group?.name ?? "Your group"}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{onlineCount} active · live updates</p>
                </div>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-black/5 animate-pulse" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-24 bg-black/5 rounded-full animate-pulse" />
                        <div className="h-3 w-16 bg-black/5 rounded-full animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto">
                  {(memberLocations ?? []).map((member) => {
                    const flag = countryCodeToFlag(member.countryCode);
                    const initials = member.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                    const isMe = member.userId === userId;
                    const isSendingWave = wavingTo === member.userId;
                    return (
                      <div key={member.userId} className="flex items-center gap-3">
                        <div className="relative flex-shrink-0">
                          <div
                            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold text-sm"
                            style={{ backgroundColor: member.avatarColor }}
                          >
                            {initials}
                          </div>
                          <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${member.isOnline ? "bg-green-400" : "bg-gray-300"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-gray-900 truncate">{member.name}</span>
                            {isMe && <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded-full flex-shrink-0">you</span>}
                          </div>
                          <div className="flex items-center gap-1 mt-0.5">
                            {flag && <span className="text-sm leading-none">{flag}</span>}
                            <span className="text-xs text-gray-500 truncate">
                              {member.city ? `${member.city}${member.country ? `, ${member.country}` : ""}` : member.country ?? (member.isOnline ? "Location unknown" : "Offline")}
                            </span>
                          </div>
                        </div>
                        {!isMe ? (
                          <button
                            onClick={() => sendWave(member.userId, member.name)}
                            disabled={isSendingWave}
                            className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90"
                            style={{ background: isSendingWave ? "rgba(79,70,229,0.15)" : "rgba(0,0,0,0.05)" }}
                          >
                            <span className="text-lg leading-none" style={{ display: "inline-block", transform: isSendingWave ? "rotate(-20deg)" : "none", transition: "transform 0.3s ease" }}>👋</span>
                          </button>
                        ) : (
                          member.latitude != null
                            ? <Navigation2 className="flex-shrink-0 w-4 h-4 text-primary" style={{ fill: "rgba(79,70,229,0.15)" }} />
                            : <div className="w-4 h-4 flex-shrink-0" />
                        )}
                      </div>
                    );
                  })}
                  {(memberLocations ?? []).length === 0 && (
                    <div className="text-center py-4">
                      <p className="text-sm text-gray-500">No one here yet</p>
                      <p className="text-xs text-gray-400 mt-1">Tap Invite to bring your family in</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reveal pill when panel is hidden */}
      <AnimatePresence>
        {!showPanel && !showInvite && (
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
                    <div key={m.userId} className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-white font-bold text-[9px]" style={{ backgroundColor: m.avatarColor }}>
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

      {/* Invite sheet */}
      <AnimatePresence>
        {showInvite && (
          <InviteSheet
            group={group ?? null}
            onClose={() => setShowInvite(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
