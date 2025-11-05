import React from "react";
import InnerImageZoom from "react-inner-image-zoom";

const ProductZoom = () => {
  return (
    <div className="productZoom max-w-md mx-auto">
      <InnerImageZoom
        zoomType="hover"
        zoomScale={1.5}
        src="https://d11qgm9a5k858y.cloudfront.net/quzulgqrp42lt45yz2am4mt3q5e7"
      />
    </div>
  );
};

export default ProductZoom;
