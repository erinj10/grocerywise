import React, { useState } from 'react';
import Paper from '@mui/material/Paper';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import { FaPesoSign } from 'react-icons/fa6';
import { Line } from 'react-chartjs-2';
import BudgetPlanner from './BudgetPlanner';

const Overview = ({ budgetTotal, budgetSpent, remaining, ratio, resetBudget, last7, setBudgetTotal, categories = [], transactions = [], orders = [], selectedMonth }) => {
  const [viewMode, setViewMode] = useState('cumulative'); // 'cumulative' | 'daily'


  // prepare daily and cumulative spend for selectedMonth
  const dailyCumulative = React.useMemo(() => {
    try {
      const [y, mo] = (selectedMonth || '').split('-').map(Number);
      const year = y || (new Date()).getFullYear();
      const month = (mo || (new Date()).getMonth() + 1) - 1;
      const days = new Date(year, month + 1, 0).getDate();
      const daily = new Array(days).fill(0);
      (transactions || []).forEach(t => {
        try {
          const d = new Date(t.date);
          if (d.getFullYear() === year && d.getMonth() === month) {
            const day = d.getDate();
            daily[day - 1] += Number(t.amount) || 0;
          }
        } catch { /* ignore per-item parse */ }
      });
      // Add order totals for the month
      (orders || []).forEach(order => {
        try {
          const d = new Date(order.createdAt);
          if (d.getFullYear() === year && d.getMonth() === month) {
            const day = d.getDate();
            daily[day - 1] += Number(order.totalAmount) || 0;
          }
        } catch { /* ignore per-item parse */ }
      });
      // cumulative
      const cum = [];
      daily.reduce((acc, v, i) => { const next = acc + v; cum[i] = next; return next; }, 0);
      return { labels: new Array(days).fill(0).map((_, i) => `${i + 1}`), daily, data: cum };
    } catch { return { labels: [], daily: [], data: [] }; }
  }, [transactions, orders, selectedMonth]);

  // determine segment color between points based on budget thresholds
  const segmentColor = (ctx) => {
    const p0 = ctx.p0DataIndex;
    const p1 = ctx.p1DataIndex;
    const v0 = (dailyCumulative.data && dailyCumulative.data[p0]) || 0;
    const v1 = (dailyCumulative.data && dailyCumulative.data[p1]) || 0;
    const threshold = Number(budgetTotal) || 0;
    const warn = threshold * 0.75;
    if (v0 > threshold || v1 > threshold) return '#ef4444';
    if (v0 > warn || v1 > warn) return '#f59e0b';
    return '#10b981';
  };

  // compute spent per category for selectedMonth
  const spentMap = React.useMemo(() => {
    const m = {};
    try {
      const [y, mo] = (selectedMonth || '').split('-').map(Number);
      const month = (mo || (new Date()).getMonth() + 1) - 1;
      const year = y || (new Date()).getFullYear();
      (transactions || []).forEach(t => {
        try {
          const d = new Date(t.date);
          if (d.getMonth() === month && d.getFullYear() === year) {
            const name = t.categoryName || (categories.find(c => c.id === t.categoryId) || {}).name || 'Uncategorized';
            m[name] = (m[name] || 0) + (Number(t.amount) || 0);
          }
        } catch { /* ignore parse errors */ }
      });
  } catch { /* ignore errors computing spentMap */ }
    return m;
  }, [transactions, selectedMonth, categories]);

  const alerts = React.useMemo(() => {
    return (categories || []).map(c => {
      const spent = spentMap[c.name] || 0;
      const cratio = c.amount > 0 ? spent / c.amount : 0;
      return { ...c, spent, ratio: cratio };
    }).filter(x => x.ratio >= 0.75);
  }, [categories, spentMap]);



  return (
    <Grid container spacing={4} sx={{ mb: 2 }}>
      {/* Top Summary Cards */}
      <Grid item xs={12}>
        <Paper sx={{
          p: 4,
          borderRadius: 4,
          background: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(59, 130, 246, 0.3)',
          mb: 4,
          mx: 'auto',
          maxWidth: 1200
        }} elevation={12}>
          <Grid container spacing={4} alignItems="center" justifyContent="center">
            <Grid item xs={12} md={4}>
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <div style={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 20px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
                }}>
                  <span style={{ fontSize: 32 }}>💰</span>
                </div>
                <Typography variant="body2" sx={{ opacity: 0.9, fontWeight: 500, mb: 2 }}>
                  Total Spent This Month
                </Typography>
                <Typography variant="h2" sx={{ fontWeight: 800, fontSize: '2.5rem', lineHeight: 1.2, mb: 1 }}>
                  {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(budgetSpent)}
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.8, fontSize: '0.9rem' }}>
                  Budget: {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(budgetTotal)}
                </Typography>
              </div>
            </Grid>
            <Grid item xs={12} md={4}>
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <div style={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 20px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
                }}>
                  <span style={{ fontSize: 32 }}>📈</span>
                </div>
                <Typography variant="body2" sx={{ opacity: 0.9, fontWeight: 500, mb: 2 }}>
                  Remaining Budget
                </Typography>
                <Typography variant="h2" sx={{ fontWeight: 800, fontSize: '2.5rem', lineHeight: 1.2, mb: 1, color: remaining <= 0 ? '#ff6b6b' : 'white' }}>
                  {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(remaining)}
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.8, fontSize: '0.9rem' }}>
                  {remaining <= 0 ? 'Over budget' : `${(ratio * 100).toFixed(0)}% used`}
                </Typography>
              </div>
            </Grid>
          </Grid>
        </Paper>
      </Grid>

      {/* Monthly line chart */}
      <Grid item xs={12}>
        {/* Chart area fits the app content width (centered) */}
  <Paper sx={{
    p: 4,
    borderRadius: 4,
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)',
    color: 'white',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 20px 60px rgba(102,126,234,0.3)',
    '&::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'url("data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.08"%3E%3Cpath d="M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
      opacity: 0.1
    },
    '&::after': {
      content: '""',
      position: 'absolute',
      top: '-50%',
      left: '-50%',
      width: '200%',
      height: '200%',
      background: 'conic-gradient(from 0deg, transparent, rgba(255,255,255,0.1), transparent)',
      animation: 'rotate 20s linear infinite',
      pointerEvents: 'none'
    },
    '@keyframes rotate': {
      '0%': { transform: 'rotate(0deg)' },
      '100%': { transform: 'rotate(360deg)' }
    }
  }} elevation={12}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 20 }}>📊</span>
              </div>
              <Typography variant="h5" sx={{ fontWeight: 600 }}>Monthly Spend Analytics</Typography>
              <div style={{ marginLeft: 16, display: 'flex', gap: 8 }}>
                <Button
                  variant={viewMode === 'cumulative' ? 'contained' : 'outlined'}
                  size="small"
                  onClick={() => setViewMode('cumulative')}
                  sx={{
                    borderRadius: 3,
                    textTransform: 'none',
                    fontWeight: 600,
                    backgroundColor: viewMode === 'cumulative' ? 'rgba(255,255,255,0.9)' : 'transparent',
                    color: viewMode === 'cumulative' ? '#667eea' : 'white',
                    borderColor: 'rgba(255,255,255,0.3)',
                    '&:hover': {
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      borderColor: 'rgba(255,255,255,0.5)'
                    }
                  }}
                >Cumulative</Button>
                <Button
                  variant={viewMode === 'daily' ? 'contained' : 'outlined'}
                  size="small"
                  onClick={() => setViewMode('daily')}
                  sx={{
                    borderRadius: 3,
                    textTransform: 'none',
                    fontWeight: 600,
                    backgroundColor: viewMode === 'daily' ? 'rgba(255,255,255,0.9)' : 'transparent',
                    color: viewMode === 'daily' ? '#667eea' : 'white',
                    borderColor: 'rgba(255,255,255,0.3)',
                    '&:hover': {
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      borderColor: 'rgba(255,255,255,0.5)'
                    }
                  }}
                >Daily</Button>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <Typography variant="body2" sx={{ opacity: 0.9 }}>Monthly Budget</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>{new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(budgetTotal)}</Typography>
            </div>
          </div>

          {/* Chart only - full width */}
          <Grid container spacing={3} sx={{ mt: 3, position: 'relative', zIndex: 1 }}>
            <Grid item xs={12}>
              <Box sx={{ width: 'calc(100% + 48px)', ml: -3 }}>
                <div style={{ height: 400, width: '100%', padding: '0 12px', boxSizing: 'border-box' }}>
                  <Line
                    data={{
                      labels: dailyCumulative.labels,
                      datasets: [
                        {
                          label: viewMode === 'cumulative' ? 'Cumulative spend' : 'Daily spend',
                          data: viewMode === 'cumulative' ? dailyCumulative.data : dailyCumulative.daily,
                          borderColor: 'rgba(255,255,255,0.9)',
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          borderWidth: 3,
                          tension: 0.3,
                          fill: true,
                          pointBackgroundColor: '#fff',
                          pointBorderColor: '#667eea',
                          pointBorderWidth: 2,
                          pointRadius: 6,
                          pointHoverRadius: 8,
                          pointHoverBackgroundColor: '#fff',
                          pointHoverBorderColor: '#764ba2',
                          pointHoverBorderWidth: 3,
                          segment: { borderColor: (ctx) => segmentColor(ctx) }
                        }
                      ]
                    }}
                    options={{
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          backgroundColor: 'rgba(0,0,0,0.9)',
                          titleColor: '#fff',
                          bodyColor: '#fff',
                          borderColor: 'rgba(255,255,255,0.2)',
                          borderWidth: 1,
                          cornerRadius: 12,
                          padding: 12,
                          callbacks: {
                            title: function(context) {
                              const dayIndex = context[0].dataIndex;
                              return `Day ${dayIndex + 1} of the month`;
                            },
                            label: function(context) {
                              const value = context.parsed.y || 0;
                              const dayIndex = context.dataIndex || 0;
                              const cumVal = (dailyCumulative.data && dailyCumulative.data[dayIndex]) || 0;
                              const remainingAtDay = Number(budgetTotal) - cumVal;
                              return [
                                `${context.dataset.label}: ${new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(value)}`,
                                `Remaining: ${new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(remainingAtDay)}`
                              ];
                            }
                          }
                        }
                      },
                      animation: { duration: 1000, easing: 'easeOutQuart' },
                      scales: {
                        x: {
                          display: true,
                          grid: { color: 'rgba(255,255,255,0.1)' },
                          ticks: {
                            color: 'rgba(255,255,255,0.8)',
                            font: { size: 12, weight: 600 }
                          },
                          title: {
                            display: true,
                            text: 'Day of Month',
                            color: 'rgba(255,255,255,0.9)',
                            font: { size: 14, weight: 700 }
                          }
                        },
                        y: {
                          display: true,
                          beginAtZero: true,
                          grid: { color: 'rgba(255,255,255,0.1)' },
                          ticks: {
                            color: 'rgba(255,255,255,0.8)',
                            font: { size: 12, weight: 600 },
                            callback: function(value) {
                              return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP', notation: 'compact' }).format(value);
                            }
                          },
                          title: {
                            display: true,
                            text: 'Amount (PHP)',
                            color: 'rgba(255,255,255,0.9)',
                            font: { size: 14, weight: 700 }
                          }
                        }
                      },
                      maintainAspectRatio: false
                    }}
                  />
                </div>
              </Box>
            </Grid>
          </Grid>
        </Paper>
      </Grid>

      {/* Spacer row to separate the chart from the lower panels */}
      <Grid item xs={12}>
        <div style={{ height: 32 }} />
      </Grid>

      {/* Bottom section: budget planner in full width */}
      <Grid container spacing={4} sx={{ position: 'relative', zIndex: 1 }}>

      {/* Enhanced Budget Planner */}
      <Grid item xs={12}>
        {/* Enhanced Budget Planner Component */}
        <BudgetPlanner
          budgetTotal={budgetTotal}
          budgetSpent={budgetSpent}
          setBudgetTotal={setBudgetTotal}
          categories={categories}
          transactions={transactions}
          onAddCategory={(cat) => {
            // This would need to be implemented in parent component
            console.log('Add category:', cat);
          }}
          onEditCategory={(id, updates) => {
            // This would need to be implemented in parent component
            console.log('Edit category:', id, updates);
          }}
          onDeleteCategory={(id) => {
            // This would need to be implemented in parent component
            console.log('Delete category:', id);
          }}
        />
      </Grid>
    </Grid>
  </Grid>
  );
};

export default Overview;
