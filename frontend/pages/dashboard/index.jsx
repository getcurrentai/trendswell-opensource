import React from 'react';
import MainLayout from '../../components/Shared/MainLayout/MainLayout';
import VedioSection from '../../components/VedioSection/VedioSection';
import PageTitle from '../../components/Shared/PageTitle/PageTitle';
import Graph from '../../components/Graph/Graph';

function Index() {
  return (
    <MainLayout>
      <div className="flex justify-start items-center w-full px-[40px] mt-[20px]">
        <PageTitle title="Dashboard" />
      </div>
      <VedioSection />
      <div className="px-[40px] mt-[20px] mb-[40px]">
        <PageTitle title="Favorited Trends" />
        <Graph />
      </div>
    </MainLayout>
  );
}

export default Index;
