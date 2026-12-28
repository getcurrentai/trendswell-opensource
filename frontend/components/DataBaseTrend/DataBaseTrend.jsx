/* eslint-disable max-len */
/* eslint-disable comma-dangle */
/* eslint-disable object-curly-newline */
/* eslint-disable react/jsx-wrap-multilines */
import { Button, Image, Input, Select, message } from "antd";
import React, { useState } from "react";
import { axios } from "../../utils/axios";

function DataBaseTrend({
  setToggle = () => false,
  toggle = () => false,
  isDownloadBtn = true,
  setOrder,
  setOrderBy,
  setSearchString,
  order,
  orderBy,
  id,
  favTrendPage = false,
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isFavLoading, setIsFavLoading] = useState(false);

  const downloadCSV = async () => {
    setIsLoading(true);

    try {
      const response = await axios.get(`/graph/download/${id}`, {
        responseType: "blob",
      });

      // Create a link element
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "graphs.csv");

      document.body.appendChild(link);
      link.click();

      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (error) {
      message.error("The CSV could not be downloaded.");
    } finally {
      setIsLoading(false);
    }
  };

  const downloadFavCSV = async () => {
    setIsFavLoading(true);

    try {
      const response = await axios.get(`/graph/download/keywords-tracking`, {
        responseType: "blob",
      });

      // Create a link element
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "graphs.csv");

      document.body.appendChild(link);
      link.click();

      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (error) {
      message.error("The CSV could not be downloaded.");
    } finally {
      setIsFavLoading(false);
    }
  };

  const handleOrderByChange = (value) => {
    setOrderBy(value);
  };

  return (
    <div className="flex justify-center items-center flex-col py-[30px] pl-[40px] bg-[#F3F7FF] w-full ">
      <div className="flex justify-center items-center w-full flex-col gap-y-[20px]  py-[20px]">
        <div className="flex justify-center items-center w-full  ">
          <div className="flex justify-center items-center w-full">
            <Input
              prefix={
                <Image
                  src="/Assets/Images/search-status.png"
                  alt="img"
                  preview={false}
                />
              }
              onChange={(e) => setSearchString(e?.target?.value)}
              className="border-hidden h-[45px] ml-[10px]"
              placeholder="Search Trends"
            />
          </div>
          <div
            className={
              isDownloadBtn
                ? "flex justify-end items-end w-full"
                : "flex justify-end pr-8 items-end w-full"
            }
          >
            <div className="flex justify-end px-[20px] items-center">
              {!toggle ? (
                <Button
                  className="flex justify-center items-center  bg-white text-[20px] font-[500] leading-normal hover:!text-black py-[20px] hover:!border-black !border-black"
                  onClick={() => setToggle(true)}
                >
                  <Image
                    src="/Assets/Images/rowVertical.png"
                    alt="img"
                    preview={false}
                  />
                  &nbsp;&nbsp;Table View
                </Button>
              ) : (
                <Button
                  className="flex justify-center items-center  bg-white text-[20px] font-[500] leading-normal hover:!text-black   py-[20px] hover:!border-black !border-black"
                  onClick={() => setToggle(false)}
                >
                  <Image
                    src="/Assets/Images/rowVertical.png"
                    alt="img"
                    preview={false}
                  />
                  &nbsp;&nbsp;Card View
                </Button>
              )}
            </div>
            <>
              {isDownloadBtn ? (
                    <div className="flex justify-end px-[10px] items-center  ">
                      <Button
                        className="flex justify-center items-center text-[#fff] !bg-[#4180FF] text-[16px] font-[500] leading-normal hover:!text-[#fff]  py-[20px]"
                        disabled={isLoading}
                        onClick={() => downloadCSV()}
                      >
                        <Image
                          src="/Assets/Images/import.png"
                          alt="img"
                          preview={false}
                        />
                        &nbsp;&nbsp;
                        {isLoading ? "DOWNLOADING" : "DOWNLOAD"}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex justify-end px-[10px] items-center  ">
                      <Button
                        className="flex justify-center items-center text-[#fff] !bg-[#4180FF] text-[16px] font-[500] leading-normal hover:!text-[#fff]  py-[20px]"
                        disabled={isFavLoading}
                        onClick={() => downloadFavCSV()}
                      >
                        <Image
                          src="/Assets/Images/import.png"
                          alt="img"
                          preview={false}
                        />
                        &nbsp;&nbsp;
                        {isFavLoading ? "DOWNLOADING" : "DOWNLOAD"}
                      </Button>
                    </div>
              )}
            </>
          </div>
        </div>

        {!favTrendPage && (
          <div className="flex justify-start items-center  gap-x-[10px] pl-[10px]  w-full">
            <Select
              placeholder="Order By"
              value={orderBy}
              style={{ width: 140, height: 35 }}
              onChange={handleOrderByChange}
              options={[
                { value: "cpc", label: "Cost per Click" },
                { value: "volumeGrowth", label: "YoY Growth" },
                { value: "competition", label: "Competition" },
                { value: "searchVolume", label: "Search Volume" },
                // Add more options as needed
              ]}
            />
            <Select
              placeholder="Order"
              value={order}
              style={{ width: 140, height: 35 }}
              onChange={(e) => setOrder(e)}
              options={[
                { value: "desc", label: "Sort high to low" },
                { value: "asc", label: "Sort low to high" },
              ]}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default DataBaseTrend;
