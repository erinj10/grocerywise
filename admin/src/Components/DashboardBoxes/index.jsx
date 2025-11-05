import React, { useEffect, useState, useRef } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import 'swiper/css/navigation';
import { FaPesoSign } from "react-icons/fa6";
import { PiBankBold } from "react-icons/pi";
import { IoBagHandle } from "react-icons/io5";
import { FaUsers } from "react-icons/fa6";
import { io as ioClient } from 'socket.io-client';

import { Navigation } from "swiper/modules";


const initialCards = [
    { id: 'sales', title: 'Total Sales', value: '₱ 0', subtitle: '', icon: <FaPesoSign className="text-3xl opacity-90" />, bg: 'from-orange-500 to-red-700', trend: '+0%'},
    { id: 'revenue', title: 'Revenue', value: '₱ 0', subtitle: '', icon: <PiBankBold className="text-3xl opacity-90" />, bg: 'from-emerald-500 to-cyan-700', trend: '+0%'},
    { id: 'orders', title: 'Total Orders', value: '0', subtitle: '', icon: <IoBagHandle className="text-3xl opacity-90" />, bg: 'from-violet-700 to-indigo-600', trend: '+0%'} ,
    { id: 'users', title: 'Total Customers', value: '0', subtitle: '', icon: <FaUsers className="text-3xl opacity-90" />, bg: 'from-slate-500 to-slate-800', trend: '-0%'}
];

// Dynamic sparkline that accepts an array of numeric data points
const Sparkline = ({ data = [], color = '#fff' }) => {
    if (!Array.isArray(data) || data.length === 0) {
        return (
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="w-full h-6" aria-hidden>
                <polyline fill="none" stroke={color} strokeWidth="2" points="0,12 100,12" />
            </svg>
        );
    }
    const w = 100;
    const h = 24;
    const len = data.length;
    const min = Math.min(...data);
    const max = Math.max(...data);
    // avoid zero-range
    const span = (max - min) || 1;
    // map data to x,y points
    const points = data.map((v, i) => {
        const x = (i / (len - 1 || 1)) * w;
        // invert y so larger values are higher on the chart
        const y = h - ((v - min) / span) * (h - 4) - 2; // padding 2px
        return `${x.toFixed(2)},${y.toFixed(2)}`;
    }).join(' ');
    return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-6" aria-hidden>
            <polyline fill="none" stroke={color} strokeWidth="2" points={points} />
        </svg>
    );
}

const DashboardBoxes = () => {
    const [cards, setCards] = useState(initialCards);
    // keep short history for sparklines per metric id
    const [history, setHistory] = useState({ sales: [], revenue: [], orders: [], users: [] });
    const MAX_POINTS = 8;
    const sockRef = useRef(null);

    useEffect(() => {
        const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
        let mounted = true;
        async function fetchMetrics() {
            try {
                const headers = { 'Content-Type': 'application/json' };
                try {
                    const stored = localStorage.getItem('admin.token');
                    if (stored) headers.Authorization = `Bearer ${stored}`;
                } catch (e) {}
                const res = await fetch(`${API_BASE}/api/admin/metrics`, { credentials: 'include', headers });
                const txt = await res.text();
                const data = txt ? JSON.parse(txt) : null;
                if (res.ok && mounted && data && data.data) {
                    const m = data.data;
                    // numeric values
                    const vals = {
                        sales: Number(m.totalSales || 0),
                        revenue: Number(m.revenue || 0),
                        orders: Number(m.totalOrders || 0),
                        users: Number(m.totalCustomers || 0),
                    };
                    // initialize history with some variation for demo if empty
                    setHistory(h => {
                        const next = { ...h };
                        Object.keys(vals).forEach(k => {
                            const cur = vals[k];
                            if (!Array.isArray(h[k]) || h[k].length === 0) {
                                // create fake historical data with some variation
                                const variation = cur * 0.05; // 5% variation
                                const fakeHistory = [];
                                for (let i = MAX_POINTS - 1; i >= 0; i--) {
                                    const factor = (Math.random() - 0.5) * 2; // -1 to 1
                                    const val = cur - (variation * factor * (i / (MAX_POINTS - 1 || 1)));
                                    fakeHistory.push(Math.max(0, val)); // ensure non-negative
                                }
                                next[k] = fakeHistory;
                            } else {
                                // if already has history, just ensure length
                                next[k] = [...h[k]].slice(-MAX_POINTS);
                            }
                        });
                        return next;
                    });
                    setCards(c => c.map(card => {
                        if (card.id === 'sales') return { ...card, value: `₱ ${vals.sales.toLocaleString()}` };
                        if (card.id === 'revenue') return {
                            ...card,
                            value: `₱ ${vals.revenue.toLocaleString()}`
                        };
                        if (card.id === 'orders') return { ...card, value: `${vals.orders.toLocaleString()}` };
                        if (card.id === 'users') return { ...card, value: `${vals.users.toLocaleString()}` };
                        return card;
                    }));
                }
            } catch (e) {
                console.warn('Failed to fetch admin metrics', e);
            }
        }
        fetchMetrics();

        // connect to socket to listen for metrics updates
        try {
            const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
            const authToken = (() => { try { return localStorage.getItem('admin.token'); } catch (e) { return null; } })();
            const sockOpts = { withCredentials: true, transports: ['websocket'] };
            if (authToken) sockOpts.auth = { token: authToken };
            sockRef.current = ioClient(serverUrl, sockOpts);
            sockRef.current.on('metrics:updated', (m) => {
                if (!m) return;
                const vals = {
                    sales: Number(m.totalSales || 0),
                    revenue: Number(m.revenue || 0),
                    orders: Number(m.totalOrders || 0),
                    users: Number(m.totalCustomers || 0),
                };
                // update history arrays
                setHistory(h => {
                    const next = { ...h };
                    Object.keys(vals).forEach(k => {
                        const arr = Array.isArray(h[k]) ? [...h[k]] : [];
                        arr.push(vals[k]);
                        if (arr.length > MAX_POINTS) arr.splice(0, arr.length - MAX_POINTS);
                        next[k] = arr;
                    });
                    return next;
                });
                // update cards values and compute simple trend (compare to previous point)
                setCards(c => c.map(card => {
                    const id = card.id;
                    const cur = vals[id] || 0;
                    // compute previous value from history if present
                    const prevArr = history[id] || [];
                    const prev = (prevArr && prevArr.length) ? prevArr[prevArr.length - 1] : null;
                    let trend = '+0%';
                    if (prev !== null && prev !== undefined && prev !== 0) {
                        const pct = ((cur - prev) / Math.abs(prev)) * 100;
                        const rounded = Math.round(pct * 10) / 10; // one decimal
                        trend = `${rounded >= 0 ? '+' : ''}${rounded}%`;
                    } else {
                        trend = '+0%';
                    }
                    if (id === 'sales') return { ...card, value: `₱ ${cur.toLocaleString()}`, trend };
                    if (id === 'revenue') return { ...card, value: `₱ ${cur.toLocaleString()}`, trend };
                    if (id === 'orders') return { ...card, value: `${cur.toLocaleString()}`, trend };
                    if (id === 'users') return { ...card, value: `${cur.toLocaleString()}`, trend };
                    return card;
                }));
            });
    } catch (e) { console.warn('Failed to initialize metrics socket', e); }

        return () => {
            mounted = false;
            try { if (sockRef.current) { sockRef.current.off('metrics:updated'); sockRef.current.close(); } } catch (e) {}
        };
    }, []);

    return (
        <div className="mt-4">
            <Swiper
                spaceBetween={12}
                slidesPerView={1}
                breakpoints={{
                    640: { slidesPerView: 2 },
                    992: { slidesPerView: 4 },
                }}
                navigation={true}
                modules={[Navigation]}
                className="dashboardBoxesSlider"
            >
                {cards.map(card => (
                    <SwiperSlide key={card.id}>
                        <div role="group" aria-label={card.title} className={`rounded-md p-4 shadow-sm border border-[rgba(0,0,0,0.04)] transition transform hover:-translate-y-1 hover:shadow-md bg-gradient-to-r text-white ${card.bg} h-36 md:h-44 flex items-center`}>
                            <div className="flex items-center gap-4 w-full">
                                <div className="flex-1">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-medium opacity-90">{card.title}</h3>
                                        <div className={`text-xs px-2 py-0.5 rounded-full bg-white/20 ${card.trend.startsWith('+') ? 'text-green-100' : 'text-red-100'} font-semibold`}>{card.trend}</div>
                                    </div>
                                    <div className="mt-2 flex items-center gap-3">
                                        <div className="text-3xl lg:text-4xl font-extrabold leading-none">{card.value}</div>
                                        <div className="w-24 h-8">
                                            <Sparkline data={history[card.id]} color="rgba(255,255,255,0.95)" />
                                        </div>
                                    </div>
                                    {card.subtitle ? <div className="mt-1 text-xs text-white/80 truncate">{card.subtitle}</div> : null}
                                    <div className="mt-2 text-xs text-white/80">Compare to previous period</div>
                                </div>
                                <div className="flex items-center justify-center w-14 h-14 bg-white/10 rounded-lg">
                                    {card.icon}
                                </div>
                            </div>
                        </div>
                    </SwiperSlide>
                ))}
            </Swiper>
        </div>
    );
};

export default DashboardBoxes;
