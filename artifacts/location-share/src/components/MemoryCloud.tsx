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

      {/* Cloud panel */}
      <div
        className="absolute z-[1000]"
        style={{ right: "8px", top: "180px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          style={{
            background: "linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(219,234,254,0.92) 60%, rgba(191,219,254,0.88) 100%)",
            borderRadius: "36px 28px 36px 36px",
            boxShadow: [
              "0 4px 24px rgba(147,197,253,0.45)",
              "0 12px 40px rgba(96,165,250,0.20)",
              "inset 0 1px 0 rgba(255,255,255,0.95)",
              "inset 0 -1px 0 rgba(147,197,253,0.30)",
            ].join(", "),
            border: "1px solid rgba(255,255,255,0.85)",
            padding: "12px 8px",
            width: "68px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            alignItems: "center",
          }}
        >
          {/* Cloud bumps decoration */}
          <div
            style={{
              position: "absolute",
              top: "-8px",
              right: "6px",
              width: "28px",
              height: "16px",
              background: "rgba(255,255,255,0.92)",
              borderRadius: "50% 50% 0 0",
              boxShadow: "0 -2px 8px rgba(147,197,253,0.3)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "-5px",
              right: "22px",
              width: "20px",
              height: "12px",
              background: "rgba(255,255,255,0.88)",
              borderRadius: "50% 50% 0 0",
              boxShadow: "0 -2px 6px rgba(147,197,253,0.25)",
            }}
          />

          {/* Heart icon at top */}
          <div className="flex items-center justify-center mb-0.5">
            <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-300" />
          </div>

          {/* 4 photo slots */}
          {photos.map((photo, i) => (
            <div key={i} className="relative group">
              {photo ? (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => handleSlotClick(i)}
                  disabled={thinkingOf === i}
                  className="relative block"
                  title={`Thinking of ${photo.label}`}
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.label}
                    className="w-12 h-12 rounded-2xl object-cover"
                    style={{
                      boxShadow: thinkingOf === i
                        ? "0 0 0 3px rgba(236,72,153,0.6), 0 4px 12px rgba(0,0,0,0.15)"
                        : "0 2px 8px rgba(0,0,0,0.18)",
                      transition: "box-shadow 0.3s",
                    }}
                  />
                  {thinkingOf === i && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: [1, 1.3, 1] }}
                      transition={{ duration: 0.6, repeat: Infinity }}
                      className="absolute -top-1 -right-1 w-4 h-4 bg-pink-500 rounded-full flex items-center justify-center"
                      style={{ boxShadow: "0 0 8px rgba(236,72,153,0.6)" }}
                    >
                      <Heart className="w-2.5 h-2.5 text-white fill-white" />
                    </motion.div>
                  )}
                  {/* Label tooltip */}
                  <div
                    className="absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{
                      background: "rgba(255,255,255,0.95)",
                      borderRadius: "10px",
                      padding: "4px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#374151",
                      boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
                      border: "1px solid rgba(0,0,0,0.06)",
                    }}
                  >
                    {photo.label}
                  </div>
                  {/* Remove — shown on hover */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => handleRemovePhoto(i, e)}
                    onKeyDown={(e) => e.key === "Enter" && handleRemovePhoto(i, e as unknown as React.MouseEvent)}
                    className="absolute -top-1.5 -left-1.5 w-4 h-4 bg-gray-400 hover:bg-red-400 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white cursor-pointer"
                    style={{ fontSize: "9px", lineHeight: 1, fontWeight: 700 }}
                    title="Remove"
                  >
                    ×
                  </div>
                </motion.button>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => handleSlotClick(i)}
                  className="w-12 h-12 rounded-2xl flex items-center justify-center transition-colors"
                  title="Add a memory photo"
                  style={{
                    background: "rgba(219,234,254,0.6)",
                    border: "1.5px dashed rgba(147,197,253,0.7)",
                  }}
                >
                  <Plus className="w-4 h-4 text-blue-400" />
                </motion.button>
              )}
            </div>
          ))}

          <div className="text-center mt-0.5" style={{ fontSize: "8px", color: "rgba(96,165,250,0.8)", lineHeight: 1.2, fontWeight: 600, letterSpacing: "0.02em" }}>
            TAP TO<br />SEND LOVE
          </div>
        </motion.div>
      </div>
    </>
  );
}
