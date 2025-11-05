import React from "react";

// Simple lightweight SVG line chart for demo purposes
const SalesChart = ({ width = 800, height = 240, data = [30, 45, 28, 50, 65, 55, 70, 85, 75, 95] }) => {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const padding = 20;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;

  const points = data
    .map((d, i) => {
      const x = padding + (i / (data.length - 1)) * innerW;
      const y = padding + (1 - (d - min) / (max - min || 1)) * innerH;
      return `${x},${y}`;
    })
    .join(" ");

  const areaPath = `M ${points.split(" ")[0]} L ${points} L ${padding + innerW},${padding + innerH} L ${padding},${padding + innerH} Z`;

  return (
    <div className="p-4 bg-white rounded-lg shadow-sm h-full">
      <h3 className="text-lg font-semibold mb-3">Sales (last 10 days)</h3>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56">
        <defs>
          <linearGradient id="areaGrad" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#areaGrad)" />
        <polyline
          fill="none"
          stroke="#2563eb"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={points}
        />
      </svg>
    </div>
  );
};

export default SalesChart;
