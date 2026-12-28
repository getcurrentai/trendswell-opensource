import React from 'react';
import MainLayout from '../../components/Shared/MainLayout/MainLayout';
import SearchHistoryTable from '../../components/SearchHistoryTable/SearchHistoryTable';

function index() {
  return (
    <MainLayout>
      <SearchHistoryTable />
    </MainLayout>
  );
}

export default index;
