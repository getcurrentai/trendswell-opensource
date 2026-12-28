import React from 'react';
import ResultSearchFilter from '../ResultResearch/ResultSearchFilter.jsx/ResultSearchFilter';
import PageTitle from '../Shared/PageTitle/PageTitle';

function FaviouteTrends() {
  return (
    <div className="flex justify-center items-center flex-col my-[50px] w-full fex-col">
      <div className="flex justify-center items-center w-full pl-[40px]">
        <PageTitle title="My Favorited Trends" />
      </div>
      <ResultSearchFilter />
    </div>
  );
}

export default FaviouteTrends;
