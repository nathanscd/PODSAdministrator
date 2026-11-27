import React, { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppSidebar } from "./navigation/AppSidebar";
import { NotificationListener } from "./NotificationListener";
import WelcomeNotificationModal from "./WelcomeNotificationModal";

export const Layout: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <NotificationListener />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9000] focus:rounded-md focus:bg-[var(--card)] focus:px-3 focus:py-2 focus:text-sm focus:text-[var(--foreground)] focus:ring-2 focus:ring-[var(--ring)]"
      >
        Pular para o conteúdo
      </a>

      <AppSidebar />
      <div className="flex min-h-screen flex-col transition-[padding-left] duration-200 ease-out lg:pl-[var(--app-sidebar-width,0px)]">
        <main id="main-content" className="flex-1 px-4 pb-6 pt-[4.5rem] sm:px-6 lg:px-8 lg:pt-6">
          <Outlet />
        </main>
      </div>
      <WelcomeNotificationModal onOpenNotifications={() => window.dispatchEvent(new CustomEvent("app:open-notifications"))} />
    </div>
  );
};

export default Layout;
