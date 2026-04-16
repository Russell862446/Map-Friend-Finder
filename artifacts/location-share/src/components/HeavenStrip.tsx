import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Trash2, Heart } from "lucide-react";
import { toast } from "sonner";

interface Memorial {
  id: number;
  slotIndex: number;
  name: string;
  photoDataUrl: string | null;
}

interface Remembrance {
  id: number;
  fromName: string;
  memorialName: string;
  createdAt: string;
}

function compressImage(file: File, maxPx = 180): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(maxPx / img.width, maxPx / img.height, 1);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.src = url;
  });
}

const RESPONSES = [
  "Nice to be remembered 🕊️",
  "Always in our hearts ❤️",
  "Forever with us 🌤️",
  "Love never fades 💛",
  "Still here in spirit 🌸",
];

function randomResponse() {
  return RESPONSES[Math.floor(Math.random() * RESPONSES.length)];
}

export default function HeavenStrip({
  groupId,
  userId,
  userName,
}: {
  groupId: number;
  userId: number;
  userName: string;
}) {
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [editSlot, setEditSlot] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhoto, setEditPhoto] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const seenRemIds = useRef<Set<number>>(new Set());

  const fetchMemorials = useCallback(async () => {
    try {
      const res = await fetch(`/api/memorials/${groupId}`);
      if (res.ok) setMemorials(await res.json());
    } catch { /* silent */ }
  }, [groupId]);

  useEffect(() => { fetchMemorials(); }, [fetchMemorials]);

  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch(`/api/remembrances/group/${groupId}`);
        if (!res.ok) return;
        const rows: Remembrance[] = await res.json();
        for (const r of rows) {
          if (!seenRemIds.current.has(r.id)) {
            seenRemIds.current.add(r.id);
            if (r.fromUserId !== userId) {
              toast.custom(() => (
                <div style={{
                  background: "rgba(255,255,255,0.95)",
                  backdropFilter: "blur(16px)",
                  border: "1px solid rgba(255,255,255,0.6)",
                  borderRadius: 18,
                  padding: "14px 18px",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
                  maxWidth: 300,
                }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#111" }}>
                    🕊️ {r.fromName} is thinking of {r.memorialName}
                  </div>
                  <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                    {randomResponse()}
                  </div>
                </div>
              ), { duration: 6000 });
            }
          }
        }
      } catch { /* silent */ }
    };
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, [groupId, userId]);

  const getMemorial = (slotIndex: number) => memorials.find((m) => m.slotIndex === slotIndex);

  const openEdit = (slotIndex: number) => {
    const m = getMemorial(slotIndex);
    setEditName(m?.name ?? "");
    setEditPhoto(m?.photoDataUrl ?? null);
    setEditSlot(slotIndex);
    setActiveSlot(null);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImage(file);
    setEditPhoto(compressed);
    e.target.value = "";
  };

  const saveMemorial = async () => {
    if (editSlot === null || !editName.trim()) return;
    const res = await fetch("/api/memorials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        groupId,
        slotIndex: editSlot,
        name: editName.trim(),
        photoDataUrl: editPhoto,
        createdByUserId: userId,
      }),
    });
    if (res.ok) {
      await fetchMemorials();
      setEditSlot(null);
    }
  };

  const deleteMemorial = async (slotIndex: number) => {
    const m = getMemorial(slotIndex);
    if (!m) return;
    await fetch(`/api/memorials/${m.id}`, { method: "DELETE" });
    await fetchMemorials();
    setActiveSlot(null);
  };

  const sendThinkingOf = async (memorial: Memorial) => {
    if (sending) return;
    setSending(true);
    try {
      await fetch("/api/remembrances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          memorialId: memorial.id,
          fromUserId: userId,
          fromName: userName,
          memorialName: memorial.name,
        }),
      });
      setActiveSlot(null);
      toast.custom(() => (
        <div style={{
          background: "rgba(79,70,229,0.95)",
          borderRadius: 18,
          padding: "14px 18px",
          boxShadow: "0 8px 32px rgba(79,70,229,0.35)",
          maxWidth: 300,
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>
            🕊️ Thinking of {memorial.name}
          </div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)", marginTop: 4 }}>
            Your family has been notified ❤️
          </div>
        </div>
      ), { duration: 5000 });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Cloud strip — right side */}
      <div
        className="absolute right-0 z-[900]"
        style={{
          top: 100,
          bottom: 0,
          width: 86,
          pointerEvents: "none",
        }}
      >
        {/* Cloud left edge SVG */}
        <svg
          viewBox="0 0 86 600"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        >
          <defs>
            <linearGradient id="cloudGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="30%" stopColor="rgba(255,255,255,0.82)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.97)" />
            </linearGradient>
          </defs>
          {/* Wavy cloud left edge */}
          <path
            d="M30,0 C14,30 26,60 18,90 C10,120 24,150 16,180 C8,210 22,240 14,270 C6,300 20,330 12,360 C4,390 18,420 10,450 C2,480 16,510 8,540 C0,570 14,590 20,600 L86,600 L86,0 Z"
            fill="url(#cloudGrad)"
          />
          {/* Extra cloud puffs at top */}
          <ellipse cx="38" cy="20" rx="22" ry="16" fill="rgba(255,255,255,0.7)" />
          <ellipse cx="52" cy="14" rx="18" ry="14" fill="rgba(255,255,255,0.7)" />
          <ellipse cx="28" cy="30" rx="16" ry="13" fill="rgba(255,255,255,0.6)" />
          <ellipse cx="60" cy="26" rx="20" ry="15" fill="rgba(255,255,255,0.65)" />
          <ellipse cx="44" cy="38" rx="24" ry="14" fill="rgba(255,255,255,0.6)" />
        </svg>

        {/* Photo slots */}
        <div
          className="absolute right-0 flex flex-col gap-4 items-center"
          style={{ top: 20, width: 72, pointerEvents: "auto" }}
        >
          {[0, 1, 2, 3].map((slotIndex) => {
            const m = getMemorial(slotIndex);
            return (
              <button
                key={slotIndex}
                onClick={() => {
                  if (m) setActiveSlot(slotIndex);
                  else openEdit(slotIndex);
                }}
                className="relative transition-all active:scale-90"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 999,
                  border: m ? "3px solid rgba(255,255,255,0.9)" : "2.5px dashed rgba(150,130,255,0.55)",
                  background: m ? "transparent" : "rgba(255,255,255,0.70)",
                  overflow: "hidden",
                  boxShadow: m ? "0 3px 14px rgba(0,0,0,0.18)" : "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                {m?.photoDataUrl ? (
                  <img src={m.photoDataUrl} alt={m.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : m ? (
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg,#c4b5fd,#818cf8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ color: "#fff", fontWeight: 800, fontSize: 18 }}>{m.name[0]}</span>
                  </div>
                ) : (
                  <Plus style={{ width: 20, height: 20, color: "rgba(120,100,220,0.7)" }} />
                )}
                {m && (
                  <div style={{
                    position: "absolute", bottom: -18, left: "50%", transform: "translateX(-50%)",
                    fontSize: 9, fontWeight: 700, color: "#555", whiteSpace: "nowrap",
                    maxWidth: 64, overflow: "hidden", textOverflow: "ellipsis",
                    textShadow: "0 0 6px #fff",
                  }}>
                    {m.name}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* "Thinking of" action sheet */}
      <AnimatePresence>
        {activeSlot !== null && (() => {
          const m = getMemorial(activeSlot);
          if (!m) return null;
          return (
            <motion.div
              key="thinking-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[2000]"
              style={{ background: "rgba(0,0,0,0.4)" }}
              onClick={() => setActiveSlot(null)}
            >
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="absolute bottom-0 left-0 right-0 rounded-t-3xl"
                style={{
                  background: "rgba(255,255,255,0.97)",
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                  paddingBottom: "env(safe-area-inset-bottom, 24px)",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-center pt-3"><div className="w-10 h-1 bg-black/15 rounded-full" /></div>
                <div className="px-6 pt-4 pb-6">
                  {/* Photo + name */}
                  <div className="flex flex-col items-center gap-3 mb-6">
                    <div style={{
                      width: 90, height: 90, borderRadius: 999,
                      border: "4px solid rgba(200,190,255,0.6)",
                      overflow: "hidden",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                    }}>
                      {m.photoDataUrl ? (
                        <img src={m.photoDataUrl} alt={m.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg,#c4b5fd,#818cf8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <span style={{ color: "#fff", fontWeight: 800, fontSize: 36 }}>{m.name[0]}</span>
                        </div>
                      )}
                    </div>
                    <div className="text-center">
                      <h2 className="text-xl font-black text-gray-900">{m.name}</h2>
                      <p className="text-sm text-gray-400 mt-0.5">Forever in our hearts</p>
                    </div>
                  </div>

                  {/* Send thinking of */}
                  <button
                    onClick={() => sendThinkingOf(m)}
                    disabled={sending}
                    className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-bold text-base mb-3 active:scale-95 transition-all"
                    style={{
                      background: sending ? "rgba(79,70,229,0.5)" : "linear-gradient(135deg,#818cf8,#4F46E5)",
                      color: "#fff",
                      boxShadow: "0 4px 18px rgba(79,70,229,0.35)",
                    }}
                  >
                    <Heart className="w-5 h-5" fill="white" />
                    {sending ? "Sending..." : `Thinking of ${m.name}`}
                  </button>

                  <p className="text-center text-xs text-gray-400 mb-4">
                    Everyone in your group will be notified ❤️
                  </p>

                  <div className="flex gap-2">
                    <button
                      onClick={() => openEdit(activeSlot)}
                      className="flex-1 py-3 rounded-2xl font-semibold text-sm border border-gray-200 active:scale-95 transition-all text-gray-600"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteMemorial(activeSlot)}
                      className="flex items-center gap-1.5 px-4 py-3 rounded-2xl font-semibold text-sm border border-red-100 active:scale-95 transition-all text-red-500"
                    >
                      <Trash2 className="w-4 h-4" /> Remove
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Edit / add memorial modal */}
      <AnimatePresence>
        {editSlot !== null && (
          <motion.div
            key="edit-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[2100]"
            style={{ background: "rgba(0,0,0,0.45)" }}
            onClick={() => setEditSlot(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="absolute bottom-0 left-0 right-0 rounded-t-3xl"
              style={{
                background: "#fff",
                paddingBottom: "env(safe-area-inset-bottom, 24px)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-center pt-3"><div className="w-10 h-1 bg-black/15 rounded-full" /></div>
              <div className="px-6 pt-4 pb-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-gray-900">
                    {getMemorial(editSlot) ? "Edit" : "Add"} memorial photo
                  </h2>
                  <button onClick={() => setEditSlot(null)} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                </div>

                {/* Photo picker */}
                <div className="flex justify-center mb-5">
                  <button
                    onClick={() => fileRef.current?.click()}
                    style={{
                      width: 100, height: 100, borderRadius: 999,
                      border: editPhoto ? "4px solid rgba(200,190,255,0.6)" : "3px dashed #c4b5fd",
                      overflow: "hidden",
                      background: editPhoto ? "transparent" : "#f5f3ff",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    {editPhoto ? (
                      <img src={editPhoto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <Plus style={{ width: 24, height: 24, color: "#818cf8" }} />
                        <span style={{ fontSize: 10, color: "#818cf8", fontWeight: 600 }}>Add photo</span>
                      </div>
                    )}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                </div>

                {/* Name */}
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. Dad, Grandma Rose..."
                  className="w-full px-4 py-3 rounded-2xl border border-gray-200 text-base font-semibold text-gray-900 outline-none focus:border-violet-400 mb-5"
                  style={{ background: "#fafafa" }}
                />

                <button
                  onClick={saveMemorial}
                  disabled={!editName.trim()}
                  className="w-full py-4 rounded-2xl font-bold text-base active:scale-95 transition-all"
                  style={{
                    background: editName.trim() ? "linear-gradient(135deg,#818cf8,#4F46E5)" : "#e5e7eb",
                    color: editName.trim() ? "#fff" : "#9ca3af",
                  }}
                >
                  Save
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
