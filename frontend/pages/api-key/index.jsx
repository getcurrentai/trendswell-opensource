import React from 'react';
import MainLayout from '../../components/Shared/MainLayout/MainLayout';
import ServerKeys from '../../components/ServerKeys/ServerKeys';

function ApiKeyPage() {
  return (
    <MainLayout>
      <div className="flex flex-col items-center justify-center w-full p-10 min-h-[calc(100vh-64px)] h-full">
        <ServerKeys />
      </div>
    </MainLayout>
  );
}

export default ApiKeyPage;
