import React from 'react';

function VedioSection() {
  return (
    <div className="flex justify-center items-center w-full h-[500px] px-[30px] my-[20px]">
      <video
        width="100%"
        height="500"
        style={{ borderRadius: '21px', width: '100%', height: '500px' }}
        controls
        className="shadow-lg"
      >
        <source src="/Assets/Images/vedio1.mp4" type="video/mp4" />
      </video>
      {/* <iframe
        style={{ borderRadius: '21px', width: '100%' }}
        title="Video Player"
        width="100%"
        height="500px"
        src="/Assets/Images/vedio1.mp4"
        frameborder="0"
        allowfullscreen
      /> */}
    </div>
  );
}

export default VedioSection;
