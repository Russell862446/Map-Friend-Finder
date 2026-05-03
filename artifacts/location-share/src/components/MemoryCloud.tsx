import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Heart } from "lucide-react";
import { toast } from "sonner";

interface MemoryPhoto {
  dataUrl: string;
  label: string;
}

const STORAGE_KEY = "memory_cloud_photos";

function loadPhotos(): (MemoryPhoto | null)[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [null, null, null, null];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 4) return parsed;
  } catch {
    // ignore
  }
  return [null, null, null, null];
}

function savePhotos(photos: (MemoryPhoto | null)[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(photos));
}

interface Props {
  userId: number | null;
  groupId: number | null;
  userName: string;
}

export default function MemoryCloud({ userId, groupId, userName }: Props) {
  const [photos, setPhotos] = useState<(MemoryPhoto | null)[]>(loadPhotos);
  const [thinkingOf, setThinkingOf] = useState<number | null>(null);
  const [labelPrompt, setLabelPrompt] = useState<{ index: number; dataUrl: string } | null>(null);
  const [labelInput, setLabelInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const addingIndexRef = useRef<number>(0);
  const seenThoughtIdsRef = useRef<Set<number>>(new Set());

  const updatePhoto = (index: number, photo: MemoryPhoto | null) => {
    setPhotos((prev) => {
      const next = [...prev];
      next[index] = photo;
      savePhotos(next);
      return next;
    });
  };

  const handleSlotClick = (index: number) => {
    if (!photos[index]) {
      addingIndexRef.current = index;
      fileInputRef.current?.click();
    } else {
      handleThinkOf(index);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setLabelPrompt({ index: addingIndexRef.current, dataUrl });
      setLabelInput("");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveLabel = () => {
    if (!labelPrompt) return;
    const label = labelInput.trim() || "Someone special";
    updatePhoto(labelPrompt.index, { dataUrl: labelPrompt.dataUrl, label });
    setLabelPrompt(null);
    setLabelInput("");
  };

  const handleRemovePhoto = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    updatePhoto(index, null);
  };

  const handleThinkOf = async (index: number) => {
    const photo = photos[index];
    if (!photo || !userId || !groupId || thinkingOf === index) return;
    setThinkingOf(index);
    try {
      await fetch("/api/thoughts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromUserId: userId, groupId, label: photo.label }),
      });
      toast(`❤️ Sending love to ${photo.label}`, {
        duration: 3000,
        style: {
          background: "linear-gradient(135deg, rgba(236,72,153,0.92) 0%, rgba(168,85,247,0.92) 100%)",
          borderRadius: "16px",
          fontWeight: "600",
          fontSize: "15px",
          color: "#fff",
          boxShadow: "0 8px 32px rgba(168,85,247,0.35)",
          border: "none",
        },
      });
    } catch {
      // silent
    } finally {
      setTimeout(() => setThinkingOf(null), 3000);
    }
  };

  const pollThoughts = useCallback(async () => {
    if (!groupId || !userId) return;
    try {
      const res = await fetch(`/api/thoughts/group/${groupId}?excludeUserId=${userId}`);
      if (!res.ok) return;
      const thoughts: Array<{ id: number; fromName: string; label: string }> = await res.json();
      for (const t of thoughts) {
        if (!seenThoughtIdsRef.current.has(t.id)) {
          seenThoughtIdsRef.current.add(t.id);
          toast(`☁️ ${t.fromName} is thinking of ${t.label} — nice to be remembered`, {
            duration: 6000,
            style: {
              background: "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(219,234,254,0.96) 100%)",
              borderRadius: "18px",
              fontWeight: "600",
              fontSize: "14px",
              color: "#1e3a5f",
              boxShadow: "0 8px 32px rgba(96,165,250,0.25)",
              border: "1px solid rgba(147,197,253,0.4)",
            },
          });
        }
      }
    } catch {
      // silent
    }
  }, [groupId, userId]);

  useEffect(() => {
    pollThoughts();
    const interval = setInterval(pollThoughts, 5000);
    return () => clearInterval(interval);
  }, [pollThoughts]);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Label prompt modal */}
      <AnimatePresence>
        {labelPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000] flex items-center justify-center px-6"
            style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)" }}
            onClick={() => setLabelPrompt(null)}
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl p-6 space-y-4"
              style={{
                background: "linear-gradient(160deg, #fff 0%, #eff6ff 100%)",
                boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
              }}
            >
              <div className="flex justify-center">
                <img
                  src={labelPrompt.dataUrl}
                  className="w-24 h-24 rounded-2xl object-cover shadow-md"
                  alt="Preview"
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                  Who is this? 💛
                </label>
                <input
                  autoFocus
                  value={labelInput}
                  onChange={(e) => setLabelInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSaveLabel()}
                  placeholder="e.g. Dad, Mum, Grandma..."
                  className="w-full rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
              <button
                onClick={handleSaveLabel}
                className="w-full h-11 rounded-xl font-semibold text-sm text-white"
                style={{
                  background: "linear-gradient(135deg, #60a5fa 0%, #818cf8 100%)",
                  boxShadow: "0 4px 16px rgba(96,165,250,0.4)",
                }}
              >
                Add to memory cloud ☁️
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cloud column — individual cloud puffs stacked vertically */}
      <div
        className="absolute z-[1000]"
        style={{ right: "6px", top: "160px", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tiny heart cloud at top */}
        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0 }}
          style={{ filter: "drop-shadow(0 4px 10px rgba(236,72,153,0.35))", position: "relative" }}
        >
          <svg viewBox="0 0 64 38" width="64" height="38">
            <defs>
              <linearGradient id="hpuff" x1="32" y1="0" x2="32" y2="38" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fff0f6" />
                <stop offset="100%" stopColor="#fce7f3" />
              </linearGradient>
            </defs>
            <rect x="5" y="14" width="54" height="22" rx="11" fill="url(#hpuff)" />
            <circle cx="16" cy="18" r="12" fill="url(#hpuff)" />
            <circle cx="32" cy="8"  r="13" fill="url(#hpuff)" />
            <circle cx="48" cy="18" r="11" fill="url(#hpuff)" />
            <ellipse cx="32" cy="10" rx="14" ry="5" fill="rgba(255,255,255,0.6)" />
          </svg>
          <div style={{ position: "absolute", top: 0, left: 0, width: 64, height: 38, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-300" style={{ marginTop: 6 }} />
          </div>
        </motion.div>

        {/* 4 photo cloud puffs */}
        {photos.map((photo, i) => {
          const delays = [0.3, 0.9, 1.5, 2.1];
          const durations = [4.2, 3.6, 4.8, 4.0];
          const gid = `cpuff${i}`;
          return (
            <motion.div
              key={i}
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: durations[i], repeat: Infinity, ease: "easeInOut", delay: delays[i] }}
              style={{ position: "relative", width: 80, height: 66 }}
              className="relative group"
            >
              {/* Cloud puff SVG */}
              <svg
                viewBox="0 0 80 66"
                width="80"
                height="66"
                style={{
                  position: "absolute",
                  top: 0, left: 0,
                  filter: thinkingOf === i
                    ? "drop-shadow(0 0 10px rgba(236,72,153,0.55)) drop-shadow(0 5px 14px rgba(147,197,253,0.45))"
                    : "drop-shadow(0 5px 14px rgba(147,197,253,0.45)) drop-shadow(0 2px 4px rgba(147,197,253,0.2))",
                  transition: "filter 0.4s",
                  overflow: "visible",
                }}
              >
                <defs>
                  <linearGradient id={gid} x1="40" y1="0" x2="40" y2="66" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#dbeafe" />
                  </linearGradient>
                </defs>
                {/* Main body */}
                <rect x="6" y="22" width="68" height="40" rx="18" fill={`url(#${gid})`} />
                {/* Top bumps */}
                <circle cx="18" cy="28" r="16" fill={`url(#${gid})`} />
                <circle cx="40" cy="14" r="18" fill={`url(#${gid})`} />
                <circle cx="62" cy="28" r="13" fill={`url(#${gid})`} />
                {/* Highlight */}
                <ellipse cx="40" cy="16" rx="16" ry="6" fill="rgba(255,255,255,0.6)" />
              </svg>

              {/* Slot content — centered in the cloud body */}
              <div
                style={{
                  position: "absolute",
                  top: 22,
                  left: 6,
                  width: 68,
                  height: 40,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {photo ? (
                  <button
                    onClick={() => handleSlotClick(i)}
                    disabled={thinkingOf === i}
                    title={`Thinking of ${photo.label}`}
                    style={{ position: "relative", display: "block", background: "none", border: "none", padding: 0, cursor: "pointer" }}
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.label}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        objectFit: "cover",
                        boxShadow: thinkingOf === i
                          ? "0 0 0 2.5px rgba(236,72,153,0.7), 0 3px 10px rgba(0,0,0,0.18)"
                          : "0 2px 8px rgba(0,0,0,0.18)",
                        transition: "box-shadow 0.3s",
                        display: "block",
                      }}
                    />
                    {thinkingOf === i && (
                      <motion.div
                        animate={{ scale: [1, 1.3, 1] }}
                        transition={{ duration: 0.6, repeat: Infinity }}
                        style={{
                          position: "absolute", top: -5, right: -5,
                          width: 14, height: 14,
                          background: "#ec4899", borderRadius: "50%",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          boxShadow: "0 0 8px rgba(236,72,153,0.6)",
                        }}
                      >
                        <Heart style={{ width: 8, height: 8, color: "#fff", fill: "#fff" }} />
                      </motion.div>
                    )}
                  </button>
                ) : (
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    onClick={() => handleSlotClick(i)}
                    title="Add a memory photo"
                    style={{
                      width: 36, height: 36,
                      borderRadius: 10,
                      background: "rgba(219,234,254,0.7)",
                      border: "1.5px dashed rgba(147,197,253,0.8)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <Plus style={{ width: 16, height: 16, color: "#60a5fa" }} />
                  </motion.button>
                )}
              </div>

              {/* Label tooltip — appears to the left */}
              {photo && (
                <div
                  className="absolute right-full mr-1 top-1/2 -translate-y-1/2 whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{
                    background: "rgba(255,255,255,0.96)",
                    borderRadius: "10px",
                    padding: "4px 10px",
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#374151",
                    boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
                    border: "1px solid rgba(0,0,0,0.06)",
                  }}
                >
                  {photo.label}
                </div>
              )}

              {/* Remove button */}
              {photo && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={(e) => handleRemovePhoto(i, e)}
                  onKeyDown={(e) => e.key === "Enter" && handleRemovePhoto(i, e as unknown as React.MouseEvent)}
                  className="absolute opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  style={{
                    top: 18, left: 2,
                    width: 16, height: 16,
                    background: "#9ca3af",
                    borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "9px", fontWeight: 700, color: "#fff",
                    lineHeight: 1,
                  }}
                  title="Remove"
                >
                  ×
                </div>
              )}
            </motion.div>
          );
        })}

        {/* "Tap to send love" label cloud */}
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 2.5 }}
          style={{ filter: "drop-shadow(0 3px 8px rgba(147,197,253,0.35))", position: "relative" }}
        >
          <svg viewBox="0 0 72 32" width="72" height="32">
            <defs>
              <linearGradient id="tpuff" x1="36" y1="0" x2="36" y2="32" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#eff6ff" />
              </linearGradient>
            </defs>
            <rect x="4" y="10" width="64" height="20" rx="10" fill="url(#tpuff)" />
            <circle cx="14" cy="14" r="10" fill="url(#tpuff)" />
            <circle cx="36" cy="6"  r="11" fill="url(#tpuff)" />
            <circle cx="58" cy="14" r="9"  fill="url(#tpuff)" />
            <ellipse cx="36" cy="7" rx="12" ry="4" fill="rgba(255,255,255,0.55)" />
          </svg>
          <div style={{ position: "absolute", top: 10, left: 4, width: 64, height: 20, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <span style={{ fontSize: "7px", fontWeight: 700, color: "rgba(96,165,250,0.9)", letterSpacing: "0.04em", textTransform: "uppercase", lineHeight: 1 }}>
              tap · send love
            </span>
          </div>
        </motion.div>
      </div>
    </>
  );
}
