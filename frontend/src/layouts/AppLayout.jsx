import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from '../components/sidebar/Sidebar';

const AppLayout = ({ children, title, subtitle, actions }) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const openMobileSidebar = () => setMobileSidebarOpen(true);

  const hasSubpageHeader = Boolean(title);

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-brand-ice flex text-slate-800 font-sans antialiased selection:bg-brand-blue selection:text-white">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main className="flex-1 h-[100dvh] min-w-0 flex flex-col overflow-hidden p-2.5 sm:p-4 lg:p-5">
        {hasSubpageHeader ? (
          <div className="bg-white rounded-[22px] sm:rounded-[26px] border border-brand-iceBorder shadow-soft-card flex flex-col flex-1 min-h-0 overflow-hidden">
            <header className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-surface-divider bg-white flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={openMobileSidebar}
                  className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors flex-shrink-0"
                  aria-label="Open navigation sidebar"
                  title="Open navigation"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>
              {actions && <div className="flex items-center gap-2.5 flex-shrink-0">{actions}</div>}
            </header>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-surface-subtle/60">
              {children}
            </div>
          </div>
        ) : React.isValidElement(children) ? (
          React.cloneElement(children, {
            onToggleMobileSidebar: openMobileSidebar
          })
        ) : (
          children
        )}
      </main>
    </div>
  );
};

export default AppLayout;
