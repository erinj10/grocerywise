import React, { useMemo, useState, useEffect } from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

const modes = ["Daily", "Weekly", "Monthly"];

function generateData(mode, baseDate) {
  // Generate mock data depending on mode
  if (mode === "Daily") {
    // hourly points
    const labels = Array.from({ length: 24 }).map((_, i) => `${i}:00`);
    const data = labels.map(() => Math.floor(Math.random() * 100) + 20);
    return { labels, data };
  }

  if (mode === "Weekly") {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const data = labels.map(() => Math.floor(Math.random() * 500) + 50);
    return { labels, data };
  }

  // Monthly - show days 1..n (simplify to 30)
  const labels = Array.from({ length: 30 }).map((_, i) => `${i + 1}`);
  const data = labels.map(() => Math.floor(Math.random() * 800) + 100);
  return { labels, data };
}

const PerformanceChart = () => {
  const [mode, setMode] = useState("Daily");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });

    const [labels, setLabels] = useState([]);
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [ordersSeries, setOrdersSeries] = useState([]);
    const [totals, setTotals] = useState({ totalSales: 0, totalOrders: 0, totalCustomers: 0 });

    // Fetch timeseries from server
    useEffect(() => {
      let mounted = true;
      async function fetchSeries() {
        setLoading(true);
        try {
          const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || 'http://localhost:8000';
          const headers = { 'Content-Type': 'application/json' };
          try { const token = localStorage.getItem('admin.token'); if (token) headers.Authorization = `Bearer ${token}`; } catch (e) {}
          const res = await fetch(`${API_BASE}/api/admin/metrics/timeseries?mode=${encodeURIComponent(mode)}&date=${encodeURIComponent(date)}`, { credentials: 'include', headers });
          if (!res.ok) throw new Error('Failed to fetch timeseries');
          const payload = await res.json();
          if (mounted && payload && payload.data) {
            setLabels(payload.data.labels || []);
            // server returns sales, customers and orders arrays plus totals
            setData(payload.data.sales || payload.data.data || []);
            setCustomersSeries(payload.data.customers || []);
            setOrdersSeries(payload.data.orders || []);
            setTotals(payload.data.totals || { totalSales: 0, totalOrders: 0, totalCustomers: 0 });
            setLoading(false);
            return;
          }
        } catch (err) {
          // fallback to mock generator on error
          console.warn('Failed to fetch timeseries, using mock data', err?.message || err);
        }
        // fallback
        const mocked = generateData(mode, date);
        if (mounted) {
          setLabels(mocked.labels);
          setData(mocked.data);
          setLoading(false);
        }
      }
      fetchSeries();
      return () => { mounted = false; };
    }, [mode, date]);

    // customers series state
    const [customersSeries, setCustomersSeries] = useState([]);

    const chartData = useMemo(() => ({
      labels,
      datasets: [
        {
          label: 'Sales',
          data,
          fill: true,
          backgroundColor: 'rgba(37,99,235,0.12)',
          borderColor: '#2563eb',
          tension: 0.3,
          yAxisID: 'ySales'
        },
        {
          label: 'Customers',
          data: customersSeries || [],
          fill: false,
          borderColor: '#10b981',
          backgroundColor: '#10b981',
          tension: 0.3,
          yAxisID: 'yCustomers'
        }
        ,
        {
          label: 'Orders',
          data: ordersSeries || [],
          fill: false,
          borderColor: '#f59e0b',
          backgroundColor: '#f59e0b',
          tension: 0.3,
          borderDash: [4,2],
          yAxisID: 'yCustomers'
        }
      ]
  }), [labels, data, customersSeries, ordersSeries]);

  const formatCurrency = (v) => {
    try { return '₱' + Number(v || 0).toLocaleString(); } catch (e) { return '₱0'; }
  };

  return (
    <div className="p-4 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">Total Sales</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400">View daily, weekly or monthly performance</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="border rounded-md px-3 py-1 text-sm bg-white dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600"
          >
            {modes.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border rounded-md px-3 py-1 text-sm bg-white dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600"
          />
        </div>
      </div>

      {/* totals summary for the selected period */}
      <div className="flex items-center gap-4 mb-4">
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-700 rounded-md">
          <div className="text-xs text-gray-500 dark:text-slate-300">Total Sales</div>
          <div className="text-sm font-semibold">{formatCurrency(totals.totalSales)}</div>
        </div>

        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-700 rounded-md">
          <div className="text-xs text-gray-500 dark:text-slate-300">Orders</div>
          <div className="text-sm font-semibold">{totals.totalOrders || 0}</div>
        </div>

        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-700 rounded-md">
          <div className="text-xs text-gray-500 dark:text-slate-300">Customers</div>
          <div className="text-sm font-semibold">{totals.totalCustomers || 0}</div>
        </div>
      </div>

      <div className="h-72 min-h-[280px]">
          <Line
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              scales: {
                ySales: { type: 'linear', position: 'left', ticks: { callback: (v) => v }, title: { display: true, text: 'Sales' } },
                yCustomers: { type: 'linear', position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Customers' } },
              },
            }}
          />
        </div>
    </div>
  );
};

export default PerformanceChart;
