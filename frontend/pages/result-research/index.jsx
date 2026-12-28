/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable object-curly-newline */
/* eslint-disable comma-dangle */
/* eslint-disable implicit-arrow-linebreak */
import React, { useEffect, useState } from "react";
import { Col, Row, message, Pagination, Spin } from "antd";
import { useRouter } from "next/router";
import { useQuery } from "react-query";
import MainLayout from "../../components/Shared/MainLayout/MainLayout";
import ResultResearch from "../../components/ResultResearch/ResultResearch";
import ChartCard from "../../components/Shared/ChartCard/ChartCard";
import { getHistoryGraph } from "../../services/history";
import DataBaseTrend from "../../components/DataBaseTrend/DataBaseTrend";
import TrendDataBaseTable from "../../components/Shared/TrendDataBaseTable/TrendDataBaseTable";
import useDebounce from "../../utils/debounce";
import WebResearch from "../../components/WebResearch/WebResearch";

const PAGE_SIZE = 30;

function Index() {
  const router = useRouter();
  const id = router?.query?.historyId;
  const trend = router?.query?.trends;
  const isTrendTrue = trend === "true";
  const [currentPage, setCurrentPage] = useState(1);
  const [toggle, setToggle] = useState(false);
  const [skip, setSkip] = useState(0);
  const [order, setOrder] = useState(null);
  const [orderBy, setOrderBy] = useState(null);
  const [isTrending, setIsTrending] = useState(isTrendTrue);
  const [isDataLoading, setIsDataLoading] = useState(true);

  const [searchString, setSearchString] = useState(null);
  const debouncedSearchTerm = useDebounce(searchString, 800);

  useEffect(() => {
    if (id) {
      setOrder("desc");
      setOrderBy("volumeGrowth");
    }
  }, [id]);

  const { data, isLoading, refetch } = useQuery(
    [
      "gettingRecentGraphs",
      skip,
      order,
      orderBy,
      debouncedSearchTerm,
      isTrending,
    ],
    () =>
      getHistoryGraph({
        skip,
        take: PAGE_SIZE,
        historyId: Number(id),
        ...(order ? { order } : {}),
        ...(orderBy ? { orderBy } : {}),
        ...(isTrending ? { isTrending } : {}),
        ...(debouncedSearchTerm ? { search: debouncedSearchTerm } : {}),
      }),
    {
      onError: (error) => {
        message.error(error.response.data.message);
      },
      onSettled: () => {
        setIsDataLoading(false);
      },
      enabled: !!id || (!!order && !!orderBy),
    }
  );

  const handlePageChange = (page) => {
    setCurrentPage(page);
    setSkip((page - 1) * PAGE_SIZE);
  };

  // Web research saved from Claude has no keyword charts: show it on its own.
  if (data?.kind === "web") {
    return (
      <MainLayout>
        <WebResearch historyId={id} />
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Spin size="large" spinning={isDataLoading}>
        <ResultResearch
          data={data?.totalGraphs}
          trend={data?.trendingGraphs}
          setIsTrending={setIsTrending}
          isTrending={isTrending}
        />
        <DataBaseTrend
          setToggle={setToggle}
          toggle={toggle}
          setOrder={setOrder}
          setOrderBy={setOrderBy}
          order={order}
          orderBy={orderBy}
          setSearchString={setSearchString}
          id={id}
        />
        <Spin size="large" spinning={isLoading}>
          <div className="w-full h-full flex items-center justify-center flex-col">
            {!toggle ? (
              <Row className="w-full h-full" gutter={[24, 0]}>
                {data?.Graph?.map((item) => (
                  <Col
                    key={item?.id}
                    className="w-full"
                    sm={24}
                    xs={24}
                    md={12}
                    lg={12}
                    xl={8}
                    xxl={8}
                  >
                    <ChartCard item={item} />
                  </Col>
                ))}
              </Row>
            ) : (
              <TrendDataBaseTable
                data={data?.Graph?.map((item) => item)}
                refetch={refetch}
              />
            )}

            {!isLoading && (
            <div className="w-full flex items-center justify-end py-5 px-4">
              <Pagination
                current={currentPage}
                total={data?.totalGraphs ?? 0}
                pageSize={PAGE_SIZE}
                showSizeChanger={false}
                onChange={handlePageChange}
              />
            </div>
            )}
          </div>
        </Spin>
      </Spin>
    </MainLayout>
  );
}

export default Index;
