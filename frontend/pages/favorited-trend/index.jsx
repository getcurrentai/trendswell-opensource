import React, { useState } from "react";
import {
  Col, Row, message, Spin, Pagination,
} from "antd";
import { useQuery } from "react-query";
import MainLayout from "../../components/Shared/MainLayout/MainLayout";
import ChartCard from "../../components/Shared/ChartCard/ChartCard";
import PageTitle from "../../components/Shared/PageTitle/PageTitle";
import DataBaseTrend from "../../components/DataBaseTrend/DataBaseTrend";
import TrendDataBaseTable from "../../components/Shared/TrendDataBaseTable/TrendDataBaseTable";
import { getkeywordTracking } from "../../services/likeunlike";
import useDebounce from "../../utils/debounce";

function Index() {
  const [toggle, setToggle] = useState(false);
  const [skip, setSkip] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [order, setOrder] = useState(null);
  const [orderBy, setOrderBy] = useState(null);

  const [searchString, setSearchString] = useState(null);
  const debouncedSearchTerm = useDebounce(searchString, 800);

  const { data: response, isLoading, refetch } = useQuery(
    [
      "keywordTracking",
      skip,
      order,
      orderBy,
      debouncedSearchTerm,
    ],
    () => getkeywordTracking({
      skip,
      take: 10,
      ...(order ? { order } : {}),
      ...(orderBy ? { orderBy } : {}),
      ...(debouncedSearchTerm ? { search: debouncedSearchTerm } : {}),
    }),
    {
      onError: (error) => {
        message.error(error?.response?.data?.message);
      },
      // Always reload when the page opens, so newly liked keywords show up.
      staleTime: 0,
      refetchOnMount: "always",
    },
  );

  const graphs = response?.graphs?.map((graph) => ({ ...graph, liked: true }));

  // const [alteredGraph, setAlteredGraph] = useState(
  //   data?.graphs?.map((graph) => ({
  //     ...graph,
  //     liked: true,
  //   })),
  // );

  // useEffect(() => {
  //   setAlteredGraph(
  //     data?.graphs?.map((graph) => ({
  //       ...graph,
  //       liked: true,
  //     })),
  //   );
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [data]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    setSkip((page - 1) * 10);
  };

  return (
    <MainLayout>
      <div className="flex justify-center items-center flex-col mt-[50px] w-full fex-col">
        <div className="flex justify-center items-center w-full pl-[40px]">
          <PageTitle title="Liked Trends" />
        </div>
        <DataBaseTrend
          setToggle={setToggle}
          toggle={toggle}
          setOrder={setOrder}
          setOrderBy={setOrderBy}
          setSearchString={setSearchString}
          isDownloadBtn={false}
          favTrendPage
        />
      </div>
      <Spin size="large" spinning={isLoading}>
        <div className="w-full mb-5 flex items-center justify-start flex-col">
          {!toggle ? (
            <Row className="w-full h-full" gutter={[24, 0]}>
              {graphs
                ?.filter((graph) => graph?.liked)
                ?.map((item) => (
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
                    <ChartCard item={item} refetch={refetch} />
                  </Col>
                ))}
            </Row>
          ) : (
            <TrendDataBaseTable
              data={graphs?.filter((graph) => graph?.liked)}
              refetch={refetch}
            />
          )}
        </div>
      </Spin>
      <div className="w-full p-4 flex justify-center items-center">
        {!isLoading && (
          <div className="w-full flex items-center justify-end py-5 px-4">
            <Pagination
              current={currentPage}
              total={response?.count}
              pageSize={10}
              showSizeChanger={false}
              onChange={handlePageChange}
            />
          </div>
        )}
      </div>
    </MainLayout>
  );
}

export default Index;
