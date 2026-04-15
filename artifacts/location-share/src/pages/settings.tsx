import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Copy, Check, MapPin, ArrowLeft, LogOut, Mail, Share2 } from "lucide-react";
import {
  useGetMe,
  getGetMeQueryKey,
  useGetGroup,
  getGetGroupQueryKey,
  useUpdateUser,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { getOrCreateDeviceId, getStoredGroupId, getStoredUserId, setStoredGroupId } from "@/lib/utils";

const AVATAR_COLORS = [
  "#4F46E5", "#7C3AED", "#DB2777", "#DC2626", "#D97706",
  "#65A30D", "#059669", "#0891B2", "#0EA5E9", "#F97316",
];

export default function SettingsPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const deviceId = getOrCreateDeviceId();
  const groupId = getStoredGroupId();
  const userId = getStoredUserId();
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { data: currentUser } = useGetMe(
    { deviceId },
    { query: { queryKey: getGetMeQueryKey({ deviceId }) } }
  );

  const { data: group } = useGetGroup(
    groupId ?? 0,
    { query: { enabled: !!groupId, queryKey: getGetGroupQueryKey(groupId ?? 0) } }
  );

  const updateUser = useUpdateUser();

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setSelectedColor(currentUser.avatarColor);
    }
  }, [currentUser]);

  const getJoinUrl = () => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    return `${window.location.origin}${base}/join?code=${group?.inviteCode ?? ""}`;
  };

  const handleCopyCode = () => {
    if (!group?.inviteCode) return;
    navigator.clipboard.writeText(group.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getWhatsAppUrl = () => {
    if (!group?.inviteCode) return "#";
    const msg = `Join my family location group "${group.name}"!\n\nTap this link to join: ${getJoinUrl()}\n\nOr open Family Location and enter code: *${group.inviteCode}*`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const getEmailUrl = () => {
    if (!group?.inviteCode) return "#";
    const subject = `Join my Family Location group — ${group.name}`;
    const body = `Hi!\n\nI'd like to share my live location with you.\n\nJoin my group "${group.name}" by tapping this link:\n${getJoinUrl()}\n\nOr open Family Location and enter invite code: ${group.inviteCode}\n\nSee you on the map!`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleNativeShare = async () => {
    if (!group?.inviteCode) return;
    const msg = `Join my family location group "${group.name}"! Use code ${group.inviteCode} or tap: ${getJoinUrl()}`;
    try {
      await navigator.share({ title: "Family Location", text: msg, url: getJoinUrl() });
    } catch {
      // user dismissed or not supported
    }
  };

  const handleSave = async () => {
    if (!userId) return;
    setIsSaving(true);
    try {
      await updateUser.mutateAsync({
        userId,
        data: { name, avatarColor: selectedColor },
      });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey({ deviceId }) });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLeaveGroup = () => {
    localStorage.removeItem("loc_group_id");
    setStoredGroupId(0);
    setLocation("/join");
  };

  const initials = (currentUser?.name ?? "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-primary px-6 pt-10 pb-16">
        <button
          data-testid="button-back"
          onClick={() => setLocation("/")}
          className="flex items-center gap-2 text-white/80 hover:text-white mb-6 transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to map
        </button>
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-bold"
            style={{ backgroundColor: selectedColor }}
          >
            {initials}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{currentUser?.name ?? "Loading..."}</h1>
            <p className="text-white/60 text-sm">Your profile</p>
          </div>
        </div>
      </div>

      <div className="px-6 -mt-8 space-y-4 pb-8">
        {/* Group invite card */}
        {group && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-card border border-border rounded-2xl p-5 shadow-sm"
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                <span className="font-semibold text-foreground text-sm">{group.name}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {group.memberCount} member{group.memberCount !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Share this code to invite family &amp; friends</p>

            {/* Invite code + copy */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 bg-muted rounded-xl px-4 py-3 text-center">
                <span
                  data-testid="text-invite-code"
                  className="text-2xl font-bold tracking-[0.3em] text-foreground"
                >
                  {group.inviteCode}
                </span>
              </div>
              <button
                data-testid="button-copy-code"
                onClick={handleCopyCode}
                className="w-12 h-12 bg-primary text-primary-foreground rounded-xl flex items-center justify-center hover:opacity-90 active:scale-95 transition-all"
                title="Copy code"
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>

            {/* Share buttons */}
            <div className="flex gap-2">
              {/* WhatsApp — real anchor so it works everywhere */}
              <a
                data-testid="button-share-whatsapp"
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm active:scale-95 transition-all no-underline"
                style={{ background: "#25D366", color: "#fff" }}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                WhatsApp
              </a>

              {/* Email — real anchor for mailto */}
              <a
                data-testid="button-share-email"
                href={getEmailUrl()}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm active:scale-95 transition-all border border-border no-underline text-foreground"
                style={{ background: "var(--muted)" }}
              >
                <Mail className="w-4 h-4" />
                Email
              </a>

              {/* Native share (mobile only) */}
              {"share" in navigator && (
                <button
                  data-testid="button-share-native"
                  onClick={handleNativeShare}
                  className="w-12 h-12 flex items-center justify-center rounded-xl border border-border active:scale-95 transition-all"
                  style={{ background: "var(--muted)" }}
                  title="More options"
                >
                  <Share2 className="w-4 h-4 text-muted-foreground" />
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* Profile settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-foreground">Your profile</h2>

          <div className="space-y-2">
            <label className="text-sm text-muted-foreground">Display name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-display-name"
              className="rounded-xl h-11"
              placeholder="Your name"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-muted-foreground">Avatar color</label>
            <div className="flex gap-2 flex-wrap">
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  data-testid={`color-${color}`}
                  onClick={() => setSelectedColor(color)}
                  className="w-9 h-9 rounded-xl transition-all"
                  style={{
                    backgroundColor: color,
                    outline: selectedColor === color ? `3px solid ${color}` : "none",
                    outlineOffset: "2px",
                    transform: selectedColor === color ? "scale(1.1)" : "scale(1)",
                  }}
                />
              ))}
            </div>
          </div>

          <button
            data-testid="button-save-profile"
            onClick={handleSave}
            disabled={isSaving}
            className="w-full h-11 bg-primary text-primary-foreground rounded-xl font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
          >
            {isSaving ? "Saving..." : saved ? "Saved!" : "Save changes"}
          </button>
        </motion.div>

        {/* Leave group */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <button
            data-testid="button-leave-group"
            onClick={handleLeaveGroup}
            className="w-full flex items-center justify-center gap-2 py-3 text-destructive text-sm font-medium hover:opacity-80 transition-opacity"
          >
            <LogOut className="w-4 h-4" />
            Leave group
          </button>
        </motion.div>
      </div>
    </div>
  );
}
