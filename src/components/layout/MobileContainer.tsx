import React from 'react';

export const MobileContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center sm:p-4 md:p-8">
      {/* Mobile Device Wrapper */}
      <div className="relative w-full h-[100dvh] sm:h-[800px] sm:max-h-[100dvh] sm:w-[390px] sm:rounded-[3rem] overflow-hidden bg-zinc-900 border-zinc-800 sm:border-[8px] shadow-2xl flex flex-col">
        {/* Simulate iPhone notch/dynamic island for aesthetics on desktop (hidden on actual mobile to use native) */}
        <div className="absolute top-0 w-full h-7 bg-transparent z-50 hidden sm:flex justify-center pointer-events-none">
          <div className="w-1/3 h-5 bg-black rounded-b-3xl"></div>
        </div>
        
        {/* Main Content Area */}
        <div className="flex-1 w-full h-full flex flex-col overflow-hidden relative">
          {children}
        </div>
      </div>
    </div>
  );
};
