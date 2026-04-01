import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Copy, Check, MapPin, ArrowLeft, LogOut } from "lucide-react";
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

  const handleCopyCode = () => {
    if (!group?.inviteCode) return;
    navigator.clipboard.writeText(group.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 text-primary" />
              <span className="font-semibold text-foreground text-sm">{group.name}</span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Share this code with people you want to track</p>
            <div className="flex items-center gap-3">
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
                className="w-12 h-12 bg-primary text-primary-foreground rounded-xl flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              {group.memberCount} member{group.memberCount !== 1 ? "s" : ""}
            </p>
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
