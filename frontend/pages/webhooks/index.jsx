import React from 'react';
import MainLayout from '../../components/Shared/MainLayout/MainLayout';
import Webhooks from '../../components/Webhooks/Webhooks';

function WebhooksPage() {
  return (
    <MainLayout>
      <div className="flex flex-col items-center justify-start w-full p-10 min-h-[calc(100vh-64px)] h-full">
        <Webhooks />
      </div>
    </MainLayout>
  );
}

export default WebhooksPage;
