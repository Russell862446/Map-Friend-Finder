import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Plus, ArrowRight, MapPin } from "lucide-react";
import {
  useGetMe,
  getGetMeQueryKey,
  useCreateGroup,
  useJoinGroup,
  getListGroupsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { getOrCreateDeviceId, setStoredGroupId, setStoredUserId } from "@/lib/utils";

const joinSchema = z.object({
  name: z.string().min(1, "Enter your name").max(30),
  inviteCode: z.string().length(6, "Code is exactly 6 characters"),
});

const createSchema = z.object({
  name: z.string().min(1, "Enter your name").max(30),
  groupName: z.string().min(1, "Enter a group name").max(50),
});

type JoinMode = "choose" | "join" | "create";

export default function JoinPage() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const prefilledCode = new URLSearchParams(search).get("code")?.toUpperCase() ?? "";
  const [mode, setMode] = useState<JoinMode>(prefilledCode ? "join" : "choose");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const deviceId = getOrCreateDeviceId();
  const queryClient = useQueryClient();
  const didPrefill = useRef(false);

  const { data: currentUser } = useGetMe(
    { deviceId },
    { query: { queryKey: getGetMeQueryKey({ deviceId }) } }
  );

  const createGroup = useCreateGroup();
  const joinGroup = useJoinGroup();

  const joinForm = useForm<z.infer<typeof joinSchema>>({
    resolver: zodResolver(joinSchema),
    defaultValues: { name: currentUser?.name ?? "", inviteCode: prefilledCode },
  });

  const createForm = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: currentUser?.name ?? "", groupName: "" },
  });

  useEffect(() => {
    if (currentUser?.id) setStoredUserId(currentUser.id);
  }, [currentUser]);

  useEffect(() => {
    if (prefilledCode && !didPrefill.current) {
      didPrefill.current = true;
      joinForm.setValue("inviteCode", prefilledCode);
    }
  }, [prefilledCode, joinForm]);

  const handleJoin = async (values: z.infer<typeof joinSchema>) => {
    if (!currentUser) return;
    setIsSubmitting(true);
    try {
      const group = await joinGroup.mutateAsync({
        data: { inviteCode: values.inviteCode.toUpperCase(), userId: currentUser.id },
      });
      setStoredGroupId(group.id);
      queryClient.invalidateQueries({ queryKey: getListGroupsQueryKey({ userId: currentUser.id }) });
      setLocation("/");
    } catch {
      joinForm.setError("inviteCode", { message: "Code not found — check it and try again" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreate = async (values: z.infer<typeof createSchema>) => {
    if (!currentUser) return;
    setIsSubmitting(true);
    try {
      const group = await createGroup.mutateAsync({
        data: { name: values.groupName, userId: currentUser.id },
      });
      setStoredGroupId(group.id);
      queryClient.invalidateQueries({ queryKey: getListGroupsQueryKey({ userId: currentUser.id }) });
      setLocation("/");
    } catch {
      createForm.setError("groupName", { message: "Something went wrong — try again" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col overflow-hidden">
      {/* Purple hero */}
      <div className="bg-primary flex-shrink-0 px-6 pt-14 pb-20 text-center relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute -top-8 -left-8 w-32 h-32 bg-white/5 rounded-full" />
        <div className="absolute top-4 right-8 w-20 h-20 bg-white/5 rounded-full" />
        <div className="absolute -bottom-4 left-1/2 w-24 h-24 bg-white/5 rounded-full" />

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center mx-auto mb-5 shadow-lg">
            <MapPin className="w-10 h-10 text-white" strokeWidth={2} />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Family Location</h1>
          <p className="text-white/65 text-sm font-medium">Always know where your people are</p>
        </motion.div>
      </div>

      {/* Bottom card */}
      <div className="flex-1 -mt-6 rounded-t-3xl bg-background px-5 pt-6 pb-8 overflow-y-auto"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 24px)" }}>

        <AnimatePresence mode="wait">
          {mode === "choose" && (
            <motion.div
              key="choose"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
              className="space-y-3"
            >
              <div className="mb-5">
                <h2 className="text-xl font-bold text-foreground">Get started</h2>
                <p className="text-sm text-muted-foreground mt-1">Join your family or create a new group</p>
              </div>

              <button
                data-testid="button-join-group"
                onClick={() => setMode("join")}
                className="w-full flex items-center gap-4 p-4 bg-card border border-border rounded-2xl active:scale-98 transition-transform text-left"
              >
                <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-foreground">Join a group</div>
                  <div className="text-sm text-muted-foreground mt-0.5">Enter a 6-letter invite code</div>
                </div>
                <ArrowRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              </button>

              <button
                data-testid="button-create-group"
                onClick={() => setMode("create")}
                className="w-full flex items-center gap-4 p-4 bg-card border border-border rounded-2xl active:scale-98 transition-transform text-left"
              >
                <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Plus className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-foreground">Create a group</div>
                  <div className="text-sm text-muted-foreground mt-0.5">Get an invite code to share</div>
                </div>
                <ArrowRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              </button>
            </motion.div>
          )}

          {mode === "join" && (
            <motion.div
              key="join"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.25 }}
            >
              <button
                onClick={() => setMode("choose")}
                className="text-sm text-muted-foreground mb-5 flex items-center gap-1 active:opacity-60 transition-opacity"
                data-testid="button-back"
              >
                ← Back
              </button>
              <h2 className="text-xl font-bold text-foreground mb-1">Join a group</h2>
              <p className="text-sm text-muted-foreground mb-6">Someone shared a 6-character code with you</p>

              <Form {...joinForm}>
                <form onSubmit={joinForm.handleSubmit(handleJoin)} className="space-y-4">
                  <FormField
                    control={joinForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Your name</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            data-testid="input-name"
                            placeholder="Mum, Dad, Alex..."
                            className="rounded-xl h-13 text-base"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={joinForm.control}
                    name="inviteCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Invite code</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            data-testid="input-invite-code"
                            placeholder="ABC123"
                            maxLength={6}
                            className="rounded-xl h-14 uppercase tracking-[0.3em] text-center text-xl font-bold"
                            onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                            autoCapitalize="characters"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <button
                    type="submit"
                    data-testid="button-submit-join"
                    disabled={isSubmitting}
                    className="w-full h-14 bg-primary text-primary-foreground rounded-2xl font-bold text-base active:opacity-80 disabled:opacity-60 transition-opacity mt-2"
                  >
                    {isSubmitting ? "Joining..." : "Join group"}
                  </button>
                </form>
              </Form>
            </motion.div>
          )}

          {mode === "create" && (
            <motion.div
              key="create"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.25 }}
            >
              <button
                onClick={() => setMode("choose")}
                className="text-sm text-muted-foreground mb-5 flex items-center gap-1 active:opacity-60 transition-opacity"
                data-testid="button-back-create"
              >
                ← Back
              </button>
              <h2 className="text-xl font-bold text-foreground mb-1">Create a group</h2>
              <p className="text-sm text-muted-foreground mb-6">You'll get a code to share with family</p>

              <Form {...createForm}>
                <form onSubmit={createForm.handleSubmit(handleCreate)} className="space-y-4">
                  <FormField
                    control={createForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Your name</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            data-testid="input-your-name"
                            placeholder="Mum, Dad, Alex..."
                            className="rounded-xl h-13 text-base"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="groupName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-foreground">Group name</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            data-testid="input-group-name"
                            placeholder="The Johnson Family"
                            className="rounded-xl h-13 text-base"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <button
                    type="submit"
                    data-testid="button-submit-create"
                    disabled={isSubmitting}
                    className="w-full h-14 bg-primary text-primary-foreground rounded-2xl font-bold text-base active:opacity-80 disabled:opacity-60 transition-opacity mt-2"
                  >
                    {isSubmitting ? "Creating..." : "Create group"}
                  </button>
                </form>
              </Form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
