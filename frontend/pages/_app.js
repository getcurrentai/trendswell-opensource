import "../styles/globals.css";
import NextNProgress from "nextjs-progressbar";
import { QueryClient, QueryClientProvider } from "react-query";
import Head from "next/head";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 3000,
    },
  },
});

function MyApp({ Component, pageProps }) {
  return (
    <>
      <Head>
        <link rel="icon" href="/Images/favicon.png" />
        <title>TrendSwell</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <NextNProgress color="#1F2937" height={3} />
      <QueryClientProvider client={queryClient}>
        <div className="my-app">
          <Component {...pageProps} />
        </div>
      </QueryClientProvider>
    </>
  );
}

export default MyApp;
