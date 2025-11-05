import React, { useRef, useEffect } from 'react';
import JsBarcode from 'jsbarcode';

export default function BarcodeGenerator({ open, onClose, value = '', label = '' }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (open && svgRef.current && value && value.trim()) {
      try {
        // Clear any existing content
        svgRef.current.innerHTML = '';
        JsBarcode(svgRef.current, value.trim(), {
          format: "CODE128",
          width: 2,
          height: 80,
          displayValue: true,
          fontSize: 12,
          margin: 10,
          background: "#ffffff",
          lineColor: "#000000"
        });
      } catch (error) {
        console.error('Error generating barcode:', error);
        // Fallback: show error message
        if (svgRef.current) {
          svgRef.current.innerHTML = `<text x="50%" y="50%" text-anchor="middle" font-size="12" fill="red">Error generating barcode</text>`;
        }
      }
    } else if (open && svgRef.current && (!value || !value.trim())) {
      // Show placeholder when no value
      svgRef.current.innerHTML = `<text x="50%" y="50%" text-anchor="middle" font-size="12" fill="gray">Enter a barcode value</text>`;
    }
  }, [value, open]);

  if (!open) return null;

  const width = 300; // Approximate width for CODE128
  const height = 100;

  const downloadSVG = () => {
    const svg = svgRef.current;
    if (!svg) return;
    // Get the actual SVG dimensions from JsBarcode
    const bbox = svg.getBBox();
    const actualWidth = bbox.width || width;
    const actualHeight = bbox.height || height;
    // Clone and set explicit size attributes so exported SVG has full resolution
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(actualWidth));
    clone.setAttribute('height', String(actualHeight));
    clone.setAttribute('viewBox', `0 0 ${actualWidth} ${actualHeight}`);
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(clone);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${label || value}-barcode.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPNG = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    // Get the actual SVG dimensions from JsBarcode
    const bbox = svg.getBBox();
    const actualWidth = bbox.width || width;
    const actualHeight = bbox.height || height;
    // Serialize a cloned SVG at actual size
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(actualWidth));
    clone.setAttribute('height', String(actualHeight));
    clone.setAttribute('viewBox', `0 0 ${actualWidth} ${actualHeight}`);
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(clone);
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      // use actual dimensions
      canvas.width = actualWidth;
      canvas.height = actualHeight;
      const ctx = canvas.getContext('2d');
      // white bg
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        const url2 = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url2;
        a.download = `${label || value}-barcode.png`;
        a.click();
        URL.revokeObjectURL(url2);
      });
      URL.revokeObjectURL(url);
    };
    img.onerror = (err) => {
      console.error('Error loading SVG for PNG conversion', err);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Barcode</h3>
          <button onClick={onClose} className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors duration-200">
            ✕
          </button>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="overflow-auto w-full">
            <svg
              ref={svgRef}
              xmlns="http://www.w3.org/2000/svg"
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="xMinYMin meet"
              style={{ width: '100%', height: height }}
              className="bg-white p-2"
            >
            </svg>
          </div>

          <div className="flex gap-3">
            <button
              onClick={downloadSVG}
              aria-label="Download barcode as SVG"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-semibold shadow-sm"
            >
              Download SVG
            </button>
            <button
              onClick={downloadPNG}
              aria-label="Download barcode as PNG"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-semibold shadow-sm"
            >
              Download PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
