import { Spin } from 'antd';
import { useRouter } from 'next/router';
import { useEffect } from 'react';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.push('/dashboard');
  }, [router]);

  return (
    <div className="flex justify-center items-center w-full h-full min-h-[100vh]">
      <Spin />
    </div>
  );
}
