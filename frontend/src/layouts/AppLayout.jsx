import React, { useState } from 'react';
import Sidebar from '../components/sidebar/Sidebar';

const AppLayout = ({ children, onOpenMobileSidebar }) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#F0F6FB] flex text-slate-800 font-sans antialiased selection:bg-[#3730FF] selection:text-white">
      {/* Left Sidebar (Image 2) */}
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content Area (Image 1 Container) */}
      <main className="flex-1 h-screen overflow-hidden p-3 sm:p-5 lg:p-6 flex flex-col min-w-0">
        {React.cloneElement(children, {
          onToggleMobileSidebar: () => setMobileSidebarOpen(true)
        })}
      </main>
    </div>
  );
};

export default AppLayout;
