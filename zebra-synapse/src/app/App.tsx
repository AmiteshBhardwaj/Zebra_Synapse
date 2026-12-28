import { Suspense } from "react";
import { PortalLoader } from "./components/layout/PortalLoader";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { AuthProvider } from "../auth/AuthContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { router } from "./routes";

export default function App() {
  return (
    <ErrorBoundary fullPage>
      <AuthProvider>
        <Suspense fallback={<PortalLoader />}>
          <RouterProvider router={router} />
        </Suspense>
        <Toaster richColors position="top-center" />
      </AuthProvider>
    </ErrorBoundary>
  );
}
