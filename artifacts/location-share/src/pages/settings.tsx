import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Copy, Check, MapPin, ArrowLeft, LogOut, Mail, Camera } from "lucide-react";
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
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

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
      if (currentUser.avatarUrl && avatarPreview === null) {
        setAvatarPreview(currentUser.avatarUrl);
      }
    }
  }, [currentUser]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d")!;
        const min = Math.min(img.width, img.height);
        const sx = (img.width - min) / 2;
        const sy = (img.height - min) / 2;
        ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
        setAvatarPreview(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCopyCode = () => {
    if (!group?.inviteCode) return;
    navigator.clipboard.writeText(group.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getInviteMessage = () => {
    const appUrl = window.location.origin;
    return `Join me on Family Location! Use code ${group?.inviteCode} to join the group "${group?.name}". Open the app here: ${appUrl}/join`;
  };

  const handleInviteEmail = () => {
    if (!group?.inviteCode) return;
    const subject = encodeURIComponent(`Join my location group "${group.name}"`);
    const body = encodeURIComponent(getInviteMessage());
    window.open(`mailto:?subject=${subject}&body=${body}`, "_self");
  };

  const handleInviteWhatsApp = () => {
    if (!group?.inviteCode) return;
    const text = encodeURIComponent(getInviteMessage());
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const handleSave = async () => {
    if (!userId) return;
    setIsSaving(true);
    try {
      await updateUser.mutateAsync({
        userId,
        data: { name, avatarColor: selectedColor, avatarUrl: avatarPreview ?? undefined },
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
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoSelect}
          />
          <button
            onClick={() => photoInputRef.current?.click()}
            className="relative w-16 h-16 rounded-2xl overflow-hidden flex-shrink-0 active:scale-95 transition-transform"
            style={{ backgroundColor: selectedColor }}
            title="Change profile photo"
          >
            {avatarPreview ? (
              <img src={avatarPreview} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <span className="text-white text-xl font-bold">{initials}</span>
            )}
            <div className="absolute inset-0 bg-black/30 flex items-end justify-center pb-1">
              <Camera className="w-4 h-4 text-white" />
            </div>
          </button>
          <div>
            <h1 className="text-xl font-bold text-white">{currentUser?.name ?? "Loading..."}</h1>
            <p className="text-white/60 text-sm">Tap photo to change</p>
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

            <div className="mt-4 space-y-2">
              <p className="text-xs text-muted-foreground font-medium">Invite via</p>
              <div className="flex gap-2">
                <button
                  data-testid="button-invite-whatsapp"
                  onClick={handleInviteWhatsApp}
                  className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: "#25D366" }}
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  WhatsApp
                </button>
                <button
                  data-testid="button-invite-email"
                  onClick={handleInviteEmail}
                  className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl font-semibold text-sm bg-muted text-foreground border border-border transition-opacity hover:opacity-80"
                >
                  <Mail className="w-5 h-5" />
                  Email
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Profile settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-5"
        >
          <h2 className="font-semibold text-foreground">Your profile</h2>

          {/* Photo upload — big and obvious */}
          <div className="flex flex-col items-center gap-3 py-2">
            <label className="text-sm font-medium text-muted-foreground self-start">Profile photo</label>
            <div className="flex items-center gap-5 w-full">
              {/* Large circle preview */}
              <button
                onClick={() => photoInputRef.current?.click()}
                className="relative w-20 h-20 rounded-full flex-shrink-0 overflow-hidden active:scale-95 transition-transform"
                style={{ backgroundColor: selectedColor, boxShadow: "0 4px 16px rgba(0,0,0,0.15)" }}
                title="Tap to choose a photo"
              >
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-white text-2xl font-bold">{initials}</span>
                )}
                {/* Camera badge */}
                <div
                  className="absolute bottom-0 right-0 w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ background: "linear-gradient(135deg,#4F46E5,#7C3AED)", border: "2px solid white" }}
                >
                  <Camera className="w-3.5 h-3.5 text-white" />
                </div>
              </button>

              {/* CTA text + button */}
              <div className="flex-1 space-y-2">
                <p className="text-sm text-foreground font-medium leading-snug">
                  {avatarPreview ? "Looking great! 📸" : "Add your face to your pin"}
                </p>
                <p className="text-xs text-muted-foreground leading-snug">
                  {avatarPreview
                    ? "Your photo shows on the map for everyone in your group."
                    : "Your photo will appear on the map so family can recognise you instantly."}
                </p>
                <button
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white active:scale-95 transition-transform"
                  style={{ background: "linear-gradient(135deg,#4F46E5,#7C3AED)" }}
                >
                  <Camera className="w-3.5 h-3.5" />
                  {avatarPreview ? "Change photo" : "Add photo"}
                </button>
                {avatarPreview && (
                  <button
                    onClick={() => setAvatarPreview(null)}
                    className="block text-xs text-muted-foreground underline underline-offset-2 mt-1"
                  >
                    Remove photo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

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
            <label className="text-sm text-muted-foreground">Pin colour</label>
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
            {isSaving ? "Saving..." : saved ? "Saved ✓" : "Save changes"}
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
