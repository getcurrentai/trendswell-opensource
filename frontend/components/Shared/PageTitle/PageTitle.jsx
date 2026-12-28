import React from 'react';

function PageTitle({ title }) {
  return (
    <div className="flex justify-start items-center w-full text-black font-[700] leading-normal text-[20px]">
      {title}
    </div>
  );
}

export default PageTitle;
