import { lazy, Suspense, type ComponentType } from "react";
import { createBrowserRouter, Navigate, RouterProvider, useParams } from "react-router-dom";
import { Loading } from "@/shared/ui/Loading";
import { RequireRole } from "./RequireRole";

function page<T extends Record<string, ComponentType>>(load: () => Promise<T>, name: keyof T) {
  return lazy(async () => ({ default: (await load())[name] }));
}

const LoginPage = page(() => import("@/pages/LoginPage/LoginPage"), "LoginPage");
const ForgotPasswordPage = page(() => import("@/pages/ForgotPasswordPage/ForgotPasswordPage"), "ForgotPasswordPage");
const ResetPasswordPage = page(() => import("@/pages/ResetPasswordPage/ResetPasswordPage"), "ResetPasswordPage");
const VerifyEmailPage = page(() => import("@/pages/VerifyEmailPage/VerifyEmailPage"), "VerifyEmailPage");
const RegisterPage = page(() => import("@/pages/RegisterPage/RegisterPage"), "RegisterPage");
const ForbiddenPage = page(() => import("@/pages/ForbiddenPage/ForbiddenPage"), "ForbiddenPage");
const NotFoundPage = page(() => import("@/pages/NotFoundPage/NotFoundPage"), "NotFoundPage");
const TestsPage = page(() => import("@/pages/TestsPage/TestsPage"), "TestsPage");
const TestBuilderPage = page(() => import("@/pages/TestBuilderPage/TestBuilderPage"), "TestBuilderPage");
const TestSettingsPage = page(() => import("@/pages/TestSettingsPage/TestSettingsPage"), "TestSettingsPage");
const PreviewPage = page(() => import("@/pages/PreviewPage/PreviewPage"), "PreviewPage");
const SharePreviewPage = page(() => import("@/pages/SharePreviewPage/SharePreviewPage"), "SharePreviewPage");
const MediaPage = page(() => import("@/pages/MediaPage/MediaPage"), "MediaPage");
const ResultsPage = page(() => import("@/pages/ResultsPage/ResultsPage"), "ResultsPage");
const ProfilePage = page(() => import("@/pages/ProfilePage/ProfilePage"), "ProfilePage");
const CalendarPage = page(() => import("@/pages/CalendarPage/CalendarPage"), "CalendarPage");
const AdminUsersPage = page(() => import("@/pages/AdminUsersPage/AdminUsersPage"), "AdminUsersPage");
const AdminTestsPage = page(() => import("@/pages/AdminTestsPage/AdminTestsPage"), "AdminTestsPage");
const AdminAuditPage = page(() => import("@/pages/AdminAuditPage/AdminAuditPage"), "AdminAuditPage");
const AdminSettingsPage = page(() => import("@/pages/AdminSettingsPage/AdminSettingsPage"), "AdminSettingsPage");
const TakeTestPage = page(() => import("@/pages/TakeTestPage/TakeTestPage"), "TakeTestPage");
const AttemptResultPage = page(() => import("@/pages/AttemptResultPage/AttemptResultPage"), "AttemptResultPage");

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/login" replace /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/login/:secret", element: <LoginPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
  { path: "/verify-email", element: <VerifyEmailPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forbidden", element: <ForbiddenPage /> },
  { path: "/t/:publicToken", element: <TakeTestPage /> },
  { path: "/attempt/:attemptToken/result", element: <AttemptResultPage /> },
  {
    element: <RequireRole role="TEACHER" />,
    children: [
      { path: "/teacher", element: <Navigate to="/teacher/tests" replace /> },
      { path: "/teacher/tests", element: <TestsPage /> },
      { path: "/teacher/calendar", element: <CalendarPage /> },
      { path: "/teacher/media", element: <MediaPage /> },
      { path: "/teacher/results/:attemptId?", element: <ResultsPage /> },
      { path: "/teacher/settings", element: <ProfilePage /> },
      { path: "/teacher/templates/:templateId", element: <TemplateRedirect /> },
    ],
  },
  {
    element: <RequireRole role="TEACHER" bare />,
    children: [
      { path: "/teacher/tests/:testId", element: <TestBuilderPage /> },
      { path: "/teacher/tests/:testId/settings", element: <TestSettingsPage /> },
      { path: "/teacher/tests/:testId/preview", element: <PreviewPage /> },
      { path: "/teacher/shares/:shareId/preview", element: <SharePreviewPage /> },
    ],
  },
  {
    element: <RequireRole role="ADMIN" />,
    children: [
      { path: "/admin", element: <Navigate to="/admin/teachers" replace /> },
      { path: "/admin/teachers", element: <AdminUsersPage /> },
      { path: "/admin/tests", element: <AdminTestsPage /> },
      { path: "/admin/audit", element: <AdminAuditPage /> },
      { path: "/admin/settings", element: <AdminSettingsPage /> },
      { path: "/admin/profile", element: <ProfilePage /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);

export function AppRouter() {
  return (
    <Suspense fallback={<Loading fullPage />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}

function TemplateRedirect() {
  const { templateId = "" } = useParams();
  return <Navigate to={`/teacher/settings?section=template&id=${templateId}`} replace />;
}