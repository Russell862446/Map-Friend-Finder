import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { toast } from "sonner";

export const PRESET_MESSAGES = [
  "Thinking of you 💭",
  "Are you okay? 🙏",
  "Come home soon 🏠",
  "Love you ❤️",
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  recipientName: string;
  recipientColor?: string;
  recipientInitials?: string;
  recipientAvatarUrl?: string | null;
  onSend: (message: string) => Promise<void>;
}

export default function QuickMessageSheet({
  isOpen,
  onClose,
  recipientName,
  recipientColor = "#4F46E5",
  recipientInitials,
  recipientAvatarUrl,
  onSend,
}: Props) {
  const [sending, setSending] = useState<string | null>(null);

  const handleSend = async (msg: string) => {
    if (sending) return;
    setSending(msg);
    try {
      await onSend(msg);
      toast(`💬 Sent to ${recipientName}!`, {
        duration: 3000,
        style: {
          background: "linear-gradient(135deg, rgba(79,70,229,0.92) 0%, rgba(124,58,237,0.92) 100%)",
          borderRadius: "16px",
          fontWeight: "600",
          fontSize: "15px",
          color: "#fff",
          boxShadow: "0 8px 32px rgba(79,70,229,0.35)",
          border: "none",
        },
      });
      onClose();
    } catch {
      // silent
    } finally {
      setSending(null);
    }
  };

  const initials = recipientInitials ?? recipientName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000]"
            style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}
            onClick={onClose}
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="fixed bottom-0 left-0 right-0 z-[2001] rounded-t-3xl"
            style={{
              background: "rgba(255,255,255,0.97)",
              backdropFilter: "blur(20px)",
              boxShadow: "0 -8px 48px rgba(0,0,0,0.18)",
              paddingBottom: "env(safe-area-inset-bottom, 24px)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full" style={{ background: "rgba(0,0,0,0.15)" }} />
            </div>

            <div className="px-5 pt-2 pb-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-sm overflow-hidden flex-shrink-0"
                    style={{ backgroundColor: recipientColor, boxShadow: "0 4px 14px rgba(0,0,0,0.15)" }}
                  >
                    {recipientAvatarUrl ? (
                      <img src={recipientAvatarUrl} alt={recipientName} className="w-full h-full object-cover" />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 font-medium">Quick message to</p>
                    <p className="text-lg font-bold text-gray-900 leading-tight">{recipientName}</p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(0,0,0,0.07)" }}
                >
                  <X className="w-4 h-4 text-gray-600" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {PRESET_MESSAGES.map((msg) => {
                  const isSending = sending === msg;
                  return (
                    <motion.button
                      key={msg}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => handleSend(msg)}
                      disabled={!!sending}
                      className="w-full py-5 px-4 rounded-2xl text-sm font-semibold text-left leading-snug disabled:opacity-60"
                      style={{
                        background: isSending
                          ? "linear-gradient(135deg, #4F46E5, #7C3AED)"
                          : "rgba(79,70,229,0.07)",
                        color: isSending ? "#fff" : "#1e1b4b",
                        border: isSending ? "none" : "1.5px solid rgba(79,70,229,0.12)",
                        boxShadow: isSending ? "0 4px 18px rgba(79,70,229,0.35)" : "none",
                        transition: "background 0.2s, color 0.2s, box-shadow 0.2s",
                      }}
                    >
                      {msg}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
