import React from 'react';
import MainLayout from '../../components/Shared/MainLayout/MainLayout';
import ClaudeAddon from '../../components/ClaudeAddon/ClaudeAddon';

function ClaudeAddonPage() {
  return (
    <MainLayout>
      <div className="flex flex-col items-center justify-start w-full p-10 min-h-[calc(100vh-64px)] h-full">
        <ClaudeAddon />
      </div>
    </MainLayout>
  );
}

export default ClaudeAddonPage;
