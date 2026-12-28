import {
  Button, Image, Input, Select,
} from "antd";
import React from "react";

function ResultSearchFilter() {
  return (
    <div className="flex justify-center items-center flex-col  py-[30px] pl-[40px] bg-[#F3F7FF] w-full ">
      <div className="flex justify-center items-center w-full flex-col gap-y-[20px]  py-[20px]">
        <div className="flex justify-center items-center w-full  ">
          <div className="flex justify-center items-center w-full">
            <Input
              prefix={(
                <Image
                  src="/Assets/Images/search-status.png"
                  alt="img"
                  preview={false}
                />
              )}
              className="border-hidden h-[45px] ml-[10px]"
              placeholder="Search Trends"
            />
          </div>
          <div className="flex justify-center items-center w-full">
            <div className="flex justify-end px-[10px] items-center  ">
              <Button className="flex justify-center items-center  bg-white text-[20px] font-[500] leading-normal hover:!text-black   py-[20px]">
                <Image
                  src="/Assets/Images/rowVertical.png"
                  alt="img"
                  preview={false}
                />
                &nbsp;&nbsp;Table
              </Button>
            </div>
            <div className="flex justify-end px-[10px] items-center  ">
              <Button className="flex justify-center items-center text-[#fff] !bg-[#4180FF] text-[16px] font-[500] leading-normal hover:!text-[#fff]  py-[20px]">
                <Image
                  src="/Assets/Images/import.png"
                  alt="img"
                  preview={false}
                />
                &nbsp;&nbsp;DOWNLOAD
              </Button>
            </div>
          </div>
        </div>
        <div className="flex justify-start items-center  gap-x-[10px] pl-[10px]  w-full">
          <Select
            placeholder="Competition"
            style={{ width: 140, height: 35 }}
            options={[
              { value: "jack", label: "Sort high to low" },
              { value: "lucy", label: "Sort low to high" },
            ]}
          />
          <Select
            placeholder="Cost per Click"
            style={{ width: 140, height: 35 }}
            options={[
              { value: "jack", label: "Sort high to low" },
              { value: "lucy", label: "Sort low to high" },
            ]}
          />
          <Select
            placeholder="YoY Growth"
            style={{ width: 140, height: 35 }}
            options={[
              { value: "jack", label: "Sort high to low" },
              { value: "lucy", label: "Sort low to high" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
export default ResultSearchFilter;
