import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { PublicLayout, AppLayout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { useAuth } from "./lib/auth";
import { supabaseConfigured } from "./lib/supabase";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import Subjects from "./pages/Subjects";
import Questionnaire from "./pages/Questionnaire";
import Projects from "./pages/Projects";
import ProjectEditor from "./pages/ProjectEditor";
import Account from "./pages/Account";
import NotFound from "./pages/NotFound";

const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminStudents = lazy(() => import("./pages/admin/AdminStudents"));
const AdminSubjects = lazy(() => import("./pages/admin/AdminSubjects"));
const AdminQuestionnaires = lazy(() => import("./pages/admin/AdminQuestionnaires"));
const AdminPayments = lazy(() => import("./pages/admin/AdminPayments"));
const AdminCodes = lazy(() => import("./pages/admin/AdminCodes"));
const AdminAiUsage = lazy(() => import("./pages/admin/AdminAiUsage"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));

function RequireAuth({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { loading, user, isAdmin, profile } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner label="جارٍ التحقق من الجلسة..." />;
  if (!supabaseConfigured || !user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (profile?.is_suspended) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h2 className="mb-3 font-display text-2xl font-extrabold">الحساب موقوف</h2>
        <p className="muted">تواصل مع إدارة المنصة لمزيد من التفاصيل.</p>
      </div>
    );
  }
  if (adminOnly && !isAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<Spinner label="جارٍ التحميل..." />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>

        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="subjects" element={<Subjects />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectEditor />} />
          <Route path="questionnaire/:slug" element={<Questionnaire />} />
          <Route path="account" element={<Account />} />
        </Route>

        <Route
          path="/admin"
          element={
            <RequireAuth adminOnly>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="subjects" element={<AdminSubjects />} />
          <Route path="questionnaires" element={<AdminQuestionnaires />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="codes" element={<AdminCodes />} />
          <Route path="ai" element={<AdminAiUsage />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
