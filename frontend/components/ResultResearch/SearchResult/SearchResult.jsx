import { Image } from "antd";
import React from "react";

function SearchResult({
  data, trend, setIsTrending, isTrending,
}) {
  return (
    <div className="flex justify-start items-center w-full py-[20px] bg-[#F3F7FF] px-[40px]">
      <div className="flex w-full justify-between items-center">
        <div className="flex w-full">
          <div className="flex justify-center items-center flex-col w-full max-w-[150px] h-full max-h-[104px] rounded-[10px] bg-white  p-[20px] ">
            <div className="flex justify-between items-center w-full gap-y-[20px] ">
              <div className="flex justify-start items-center w-full  ">
                <Image
                  src="/Assets/Images/result.png"
                  alt="img"
                  preview={false}
                  width={20}
                  height={20}
                />
              </div>
              <div className="flex justify-end items-center w-full text-[#545F71]  text-[14px]  font-[600] leading-normal">
                Results
              </div>
            </div>
            <div className="flex justify-center items-center w-full text-[24px] font-[600] leading-normal">
              {data}
            </div>
          </div>
          <div
            className={
              isTrending
                ? "flex justify-center ml-4 items-center flex-col w-full  max-w-[150px] rounded-[10px] bg-white p-[20px] cursor-pointer shadow-lg border-1 border-black border-solid"
                : "flex justify-center ml-4 items-center flex-col w-full  max-w-[150px] rounded-[10px] bg-white p-[20px] cursor-pointer"
            }
            onClick={() => setIsTrending(!isTrending)}
          >
            <div className="flex justify-between items-center w-full gap-y-[20px] ">
              <div className="flex justify-start items-center w-full   ">
                <Image
                  src="/Assets/Images/chart.png"
                  alt="img"
                  preview={false}
                  width={20}
                  height={20}
                />
              </div>
              <div className="flex justify-end items-center w-full text-[#545F71]  text-[14px]  font-[600] leading-normal">
                Trends
              </div>
            </div>
            <div className="flex justify-center items-center w-full text-[24px] font-[600] leading-normal">
              {trend}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default SearchResult;
