import React from "react";
import SearchResult from "./SearchResult/SearchResult";
import PageTitle from "../Shared/PageTitle/PageTitle";

function ResultResearch({
  data, trend, setIsTrending, isTrending,
}) {
  return (
    <div className="my-[50px]">
      <div className="flex justify-start items-center pl-[40px] w-full">
        <PageTitle title="Research Results" />
      </div>
      <div className="flex justify-center items-center flex-col w-full gap-y-[30px]">
        <SearchResult
          data={data}
          trend={trend}
          setIsTrending={setIsTrending}
          isTrending={isTrending}
        />
      </div>
    </div>
  );
}

export default ResultResearch;
