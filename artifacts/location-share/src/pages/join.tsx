import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { MapPin, Users, ArrowRight } from "lucide-react";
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
  name: z.string().min(1, "Please enter your name").max(30),
  inviteCode: z.string().min(6, "Invite code must be 6 characters").max(6),
});

const createSchema = z.object({
  name: z.string().min(1, "Please enter your name").max(30),
  groupName: z.string().min(1, "Please enter a group name").max(50),
});

type JoinMode = "choose" | "join" | "create";

export default function JoinPage() {
  const [, setLocation] = useLocation();
  const [mode, setMode] = useState<JoinMode>("choose");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const deviceId = getOrCreateDeviceId();
  const queryClient = useQueryClient();

  const { data: currentUser } = useGetMe(
    { deviceId },
    { query: { queryKey: getGetMeQueryKey({ deviceId }) } }
  );

  const createGroup = useCreateGroup();
  const joinGroup = useJoinGroup();

  useEffect(() => {
    if (currentUser?.id) {
      setStoredUserId(currentUser.id);
    }
  }, [currentUser]);

  const joinForm = useForm<z.infer<typeof joinSchema>>({
    resolver: zodResolver(joinSchema),
    defaultValues: { name: currentUser?.name ?? "", inviteCode: "" },
  });

  const createForm = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: currentUser?.name ?? "", groupName: "" },
  });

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
      joinForm.setError("inviteCode", { message: "Invalid invite code" });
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
      createForm.setError("groupName", { message: "Failed to create group" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Hero */}
      <div className="bg-primary pt-12 pb-16 px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <MapPin className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Family Location</h1>
          <p className="text-white/70 text-sm">See your people, wherever they are</p>
        </motion.div>
      </div>

      {/* Card */}
      <div className="flex-1 -mt-8 rounded-t-3xl bg-background px-6 pt-8 pb-8">
        {mode === "choose" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-4"
          >
            <div>
              <h2 className="text-xl font-bold text-foreground mb-1">Get started</h2>
              <p className="text-sm text-muted-foreground">Join your family group or create a new one</p>
            </div>

            <button
              data-testid="button-join-group"
              onClick={() => setMode("join")}
              className="w-full flex items-center gap-4 p-5 bg-card border border-border rounded-2xl hover:border-primary/40 transition-all group text-left"
            >
              <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <Users className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-foreground">Join a group</div>
                <div className="text-sm text-muted-foreground">Enter an invite code from someone</div>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </button>

            <button
              data-testid="button-create-group"
              onClick={() => setMode("create")}
              className="w-full flex items-center gap-4 p-5 bg-card border border-border rounded-2xl hover:border-primary/40 transition-all group text-left"
            >
              <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <MapPin className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-foreground">Create a group</div>
                <div className="text-sm text-muted-foreground">Start a new group and invite others</div>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </button>
          </motion.div>
        )}

        {mode === "join" && (
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <button
              onClick={() => setMode("choose")}
              className="text-sm text-muted-foreground mb-6 hover:text-foreground transition-colors"
              data-testid="button-back"
            >
              &larr; Back
            </button>
            <h2 className="text-xl font-bold text-foreground mb-1">Join a group</h2>
            <p className="text-sm text-muted-foreground mb-6">Enter the 6-character invite code</p>

            <Form {...joinForm}>
              <form onSubmit={joinForm.handleSubmit(handleJoin)} className="space-y-4">
                <FormField
                  control={joinForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          data-testid="input-name"
                          placeholder="e.g. Mum, Dad, Alex..."
                          className="rounded-xl h-12"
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
                      <FormLabel>Invite code</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          data-testid="input-invite-code"
                          placeholder="ABC123"
                          maxLength={6}
                          className="rounded-xl h-12 uppercase tracking-widest text-center text-lg font-bold"
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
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
                  className="w-full h-12 bg-primary text-primary-foreground rounded-xl font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
                >
                  {isSubmitting ? "Joining..." : "Join group"}
                </button>
              </form>
            </Form>
          </motion.div>
        )}

        {mode === "create" && (
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <button
              onClick={() => setMode("choose")}
              className="text-sm text-muted-foreground mb-6 hover:text-foreground transition-colors"
              data-testid="button-back-create"
            >
              &larr; Back
            </button>
            <h2 className="text-xl font-bold text-foreground mb-1">Create a group</h2>
            <p className="text-sm text-muted-foreground mb-6">You'll get an invite code to share</p>

            <Form {...createForm}>
              <form onSubmit={createForm.handleSubmit(handleCreate)} className="space-y-4">
                <FormField
                  control={createForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          data-testid="input-your-name"
                          placeholder="e.g. Mum, Dad, Alex..."
                          className="rounded-xl h-12"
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
                      <FormLabel>Group name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          data-testid="input-group-name"
                          placeholder="e.g. The Johnson Family"
                          className="rounded-xl h-12"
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
                  className="w-full h-12 bg-primary text-primary-foreground rounded-xl font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
                >
                  {isSubmitting ? "Creating..." : "Create group"}
                </button>
              </form>
            </Form>
          </motion.div>
        )}
      </div>
    </div>
  );
}
