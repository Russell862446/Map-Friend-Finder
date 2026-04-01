import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import MapPage from "@/pages/map";
import JoinPage from "@/pages/join";
import SettingsPage from "@/pages/settings";
import { useEffect, useState } from "react";
import { getOrCreateDeviceId, getStoredGroupId } from "@/lib/utils";
import {
  useGetMe,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10000,
    },
  },
});

function AppRouter() {
  const [, setLocation] = useLocation();
  const [initialized, setInitialized] = useState(false);
  const deviceId = getOrCreateDeviceId();

  const { data: currentUser } = useGetMe(
    { deviceId },
    { query: { queryKey: getGetMeQueryKey({ deviceId }) } }
  );

  useEffect(() => {
    if (!currentUser) return;
    const groupId = getStoredGroupId();
    if (!groupId) {
      const currentPath = window.location.pathname;
      const base = import.meta.env.BASE_URL.replace(/\/$/, "");
      const relativePath = currentPath.replace(base, "") || "/";
      if (relativePath !== "/join") {
        setLocation("/join");
      }
    }
    setInitialized(true);
  }, [currentUser, setLocation]);

  if (!initialized && !getStoredGroupId()) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/" component={MapPage} />
      <Route path="/join" component={JoinPage} />
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AppRouter />
        </WouterRouter>
        <Toaster />
        <SonnerToaster position="top-center" />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
