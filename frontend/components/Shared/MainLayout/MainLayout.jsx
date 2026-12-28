/* eslint-disable object-curly-newline */
/* eslint-disable max-len */
import React from "react";
import { Image, Layout, theme } from "antd";
import { ApiOutlined, RobotOutlined } from "@ant-design/icons";
import { useRouter } from "next/router";

const { Header, Content, Sider } = Layout;

const menuItems = [
  {
    label: "Home",
    path: "/dashboard",
    activeIcon: "/Assets/Images/homeA.svg",
    icon: "/Assets/Images/home.svg",
  },
  {
    label: "Trend Search",
    path: "/trend-search",
    alsoActiveOn: ["/result-research"],
    activeIcon: "/Assets/Images/tsearch.svg",
    icon: "/Assets/Images/search-normal.svg",
  },
  {
    label: "Search History",
    path: "/search-history",
    activeIcon: "/Assets/Images/searchA.svg",
    icon: "/Assets/Images/search.svg",
  },
  {
    label: "Liked Keywords",
    path: "/favorited-trend",
    activeIcon: "/Assets/Images/heart-white.svg",
    icon: "/Assets/Images/heart-black.svg",
  },
  {
    label: "API Keys",
    path: "/api-key",
    activeIcon: "/Assets/Images/Integrations-white.png",
    icon: "/Assets/Images/Integrations-black.svg",
  },
  {
    label: "Webhooks",
    path: "/webhooks",
    antIcon: ApiOutlined,
  },
  {
    label: "Claude add-on",
    path: "/claude-addon",
    antIcon: RobotOutlined,
  },
];

function MainLayout({ children }) {
  const router = useRouter();

  const {
    token: { colorBgContainer },
  } = theme.useToken();

  return (
    <Layout className="!max-w-[1440px]">
      <Sider
        style={{
          overflow: "auto",
          height: "100vh",
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 1000,
          background: "#fff",
        }}
      >
        <div className="w-[200px]  px-[5px]">
          <div className="flex justify-center items-center w-full my-[40px]">
            <Image
              src="/Assets/Images/trendswell.png"
              alt="logo"
              width={160}
              height={20}
              preview={false}
            />
          </div>

          {menuItems.map((item) => {
            const active =
              router.pathname === item.path ||
              (item.alsoActiveOn || []).includes(router.pathname);
            const AntIcon = item.antIcon;
            return (
              <div
                key={item.path}
                className="flex justify-center items-center w-full gap-y-[5px] flex-col mb-2"
                onClick={() => router.push(item.path)}
              >
                <div
                  className={
                    active
                      ? "flex justify-start items-center w-full h-[53px] rounded-[10px] bg-[#1F2937] px-[20px] gap-x-[10px] cursor-pointer"
                      : "flex justify-start items-center w-full h-[53px] rounded-[10px] px-[20px] gap-x-[10px] cursor-pointer"
                  }
                >
                  <div className="flex justify-center items-center w-[24px] h-[24px]  ">
                    {AntIcon ? (
                      <AntIcon
                        style={{
                          fontSize: 22,
                          color: active ? "#fff" : "#1F2937",
                        }}
                      />
                    ) : (
                      <Image
                        src={active ? item.activeIcon : item.icon}
                        alt="img"
                        preview={false}
                        width="100%"
                        height="100%"
                      />
                    )}
                  </div>
                  <div
                    className={
                      active
                        ? "flex justify-center items-center  text-[#fff] font-[700] text-[14px]  "
                        : "flex justify-center items-center  text-[#1F2937] font-[700] text-[14px]"
                    }
                  >
                    {item.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Sider>
      <Layout>
        <Header
          style={{
            padding: 0,
            background: colorBgContainer,
            overflow: "auto",
            position: "fixed",
            left: 0,
            top: 0,
            right: 0,
            zIndex: "700",
          }}
        />
        <Content>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignContent: "center",
              width: "100%",
              paddingTop: "60px",
            }}
          >
            <div className="w-full ml-[200px] ">{children}</div>
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

export default MainLayout;
