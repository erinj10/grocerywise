import React, { useMemo, useState } from 'react';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import LinearProgress from '@mui/material/LinearProgress';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js';
import { FaBrain, FaLightbulb, FaRocket, FaShieldAlt, FaCoins, FaChartLine, FaExclamationTriangle } from 'react-icons/fa';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

// AI-powered financial advice engine with advanced analytics
const generateAIAdvice = (data) => {
  const { spentByCat, monthlyTotals, budgetTotal, spentThisMonth, spentLastMonth, categories } = data;

  const advice = [];
  const totalSpent = spentThisMonth;
  const budgetLeft = budgetTotal - totalSpent;
  const savingsRate = budgetTotal > 0 ? (budgetLeft / budgetTotal) * 100 : 0;

  // Budget Health Analysis
  if (totalSpent > budgetTotal * 1.1) {
    advice.push({
      type: 'critical',
      icon: FaExclamationTriangle,
      title: 'Budget Alert 🚨',
      message: 'You\'ve exceeded your budget by 10%+. Consider implementing stricter spending controls immediately.',
      impact: 'high',
      category: 'budget_health'
    });
  } else if (totalSpent > budgetTotal) {
    advice.push({
      type: 'warning',
      icon: FaShieldAlt,
      title: 'Budget Warning ⚠️',
      message: 'You\'re slightly over budget. Review your spending patterns and adjust accordingly.',
      impact: 'medium',
      category: 'budget_health'
    });
  }

  // Savings Analysis
  if (savingsRate < 10) {
    advice.push({
      type: 'improvement',
      icon: FaCoins,
      title: 'Savings Opportunity 💰',
      message: 'Your savings rate is below 10%. Aim for 20% of income. Consider automating transfers to savings.',
      impact: 'high',
      category: 'savings'
    });
  } else if (savingsRate >= 20) {
    advice.push({
      type: 'positive',
      icon: FaRocket,
      title: 'Excellent Savings! 🚀',
      message: `You're saving ${savingsRate.toFixed(0)}% of your income. Consider investing or building an emergency fund.`,
      impact: 'low',
      category: 'savings'
    });
  }

  // Spending Pattern Analysis
  const topCategories = Object.entries(spentByCat)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 3);

  if (topCategories.length > 0) {
    const [topCat, topAmount] = topCategories[0];
    const percentage = budgetTotal > 0 ? (topAmount / budgetTotal) * 100 : 0;

    if (percentage > 40) {
      advice.push({
        type: 'analysis',
        icon: FaChartLine,
        title: 'Spending Concentration 📊',
        message: `${topCat} represents ${percentage.toFixed(0)}% of your spending. Consider diversifying or finding cost-effective alternatives.`,
        impact: 'medium',
        category: 'spending_patterns'
      });
    }
  }

  // Trend Analysis
  const trend = spentThisMonth - spentLastMonth;
  if (Math.abs(trend) > budgetTotal * 0.1) {
    if (trend > 0) {
      advice.push({
        type: 'warning',
        icon: FaExclamationTriangle,
        title: 'Spending Increase 📈',
        message: `Your spending increased by ₱${trend.toFixed(2)} compared to last month. Review recent purchases.`,
        impact: 'medium',
        category: 'trends'
      });
    } else {
      advice.push({
        type: 'positive',
        icon: FaRocket,
        title: 'Spending Decrease 📉',
        message: `Great job! You reduced spending by ₱${Math.abs(trend).toFixed(2)} compared to last month.`,
        impact: 'low',
        category: 'trends'
      });
    }
  }

  // Category-specific insights
  const categoryInsights = [];
  categories.forEach(cat => {
    const spent = spentByCat[cat.name] || 0;
    const allocated = cat.amount || 0;

    if (spent > allocated && allocated > 0) {
      categoryInsights.push({
        type: 'warning',
        icon: FaExclamationTriangle,
        title: `${cat.name} Over Budget`,
        message: `You're ₱${(spent - allocated).toFixed(2)} over budget in ${cat.name}. Consider reducing expenses here.`,
        impact: 'medium',
        category: 'category_specific'
      });
    }
  });

  // Personalized Recommendations
  if (totalSpent < budgetTotal * 0.7) {
    advice.push({
      type: 'opportunity',
      icon: FaLightbulb,
      title: 'Bonus Savings Opportunity 💡',
      message: `You're under budget! Consider treating yourself or redirecting ₱${(budgetTotal * 0.7 - totalSpent).toFixed(2)} to savings.`,
      impact: 'low',
      category: 'opportunities'
    });
  }

  // AI-like predictive insights
  const avgMonthly = monthlyTotals.reduce((sum, month) => sum + month.total, 0) / monthlyTotals.length;
  const projectedYearEnd = avgMonthly * 12;

  advice.push({
    type: 'prediction',
    icon: FaBrain,
    title: 'AI Prediction 🤖',
    message: `Based on your spending patterns, your projected annual spending is ₱${projectedYearEnd.toFixed(2)}. Consider adjusting your budget accordingly.`,
    impact: 'low',
    category: 'predictions'
  });

  return [...advice, ...categoryInsights].sort((a, b) => {
    const impactOrder = { high: 3, medium: 2, low: 1 };
    return impactOrder[b.impact] - impactOrder[a.impact];
  });
};

const SmartInsights = ({ transactions = [], orders = [], categories = [], selectedMonth, budgetTotal = 0, savingsGoal = 1000 }) => {
  const [goal, setGoal] = useState(savingsGoal);

  // build monthly totals for last 6 months
  const monthlyTotals = useMemo(() => {
    const now = selectedMonth ? new Date(selectedMonth + '-01') : new Date();
    const arr = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let total = (transactions || []).reduce((s, t) => {
        try {
          const td = new Date(t.date);
          if (td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth()) return s + (Number(t.amount) || 0);
        } catch (e) {}
        return s;
      }, 0);
      // Add order totals for the month
      total += (orders || []).reduce((s, order) => {
        try {
          const od = new Date(order.createdAt);
          if (od.getFullYear() === d.getFullYear() && od.getMonth() === d.getMonth()) return s + (Number(order.totalAmount) || 0);
        } catch (e) {}
        return s;
      }, 0);
      arr.push({ key, label: d.toLocaleString(undefined, { month: 'short' }), total });
    }
    return arr;
  }, [transactions, orders, selectedMonth]);

  const spentThisMonth = monthlyTotals[monthlyTotals.length - 1]?.total || 0;
  const spentLastMonth = monthlyTotals[monthlyTotals.length - 2]?.total || 0;

  // spent per category for selectedMonth
  const spentByCat = useMemo(() => {
    const map = {};
    try {
      const [y, mo] = (selectedMonth || '').split('-').map(Number);
      const month = (mo || (new Date()).getMonth() + 1) - 1;
      const year = y || (new Date()).getFullYear();
      (transactions || []).forEach(t => {
        const d = new Date(t.date);
        if (d.getMonth() === month && d.getFullYear() === year) {
          const name = t.categoryName || (categories.find(c => c.id === t.categoryId) || {}).name || 'Uncategorized';
          map[name] = (map[name] || 0) + (Number(t.amount) || 0);
        }
      });
    } catch (e) {}
    return map;
  }, [transactions, categories, selectedMonth]);

  // Generate AI-powered financial advice
  const aiAdvice = useMemo(() =>
    generateAIAdvice({
      spentByCat,
      monthlyTotals,
      budgetTotal,
      spentThisMonth,
      spentLastMonth,
      categories
    }), [spentByCat, monthlyTotals, budgetTotal, spentThisMonth, spentLastMonth, categories]
  );

  const progressToGoal = Math.min(1, ((goal - Math.max(0, budgetTotal - spentThisMonth)) / goal));

  // Financial health score (0-100)
  const financialScore = useMemo(() => {
    let score = 50; // Base score

    // Budget adherence (30 points)
    const budgetRatio = spentThisMonth / budgetTotal;
    if (budgetRatio <= 0.8) score += 30;
    else if (budgetRatio <= 1.0) score += 15;
    else if (budgetRatio <= 1.1) score += 5;

    // Savings rate (25 points)
    const savingsRate = budgetTotal > 0 ? ((budgetTotal - spentThisMonth) / budgetTotal) * 100 : 0;
    if (savingsRate >= 20) score += 25;
    else if (savingsRate >= 10) score += 15;
    else if (savingsRate >= 5) score += 5;

    // Spending diversity (15 points)
    const categoryCount = Object.keys(spentByCat).length;
    if (categoryCount >= 5) score += 15;
    else if (categoryCount >= 3) score += 10;
    else if (categoryCount >= 2) score += 5;

    // Trend improvement (15 points)
    const trend = spentThisMonth - spentLastMonth;
    if (trend < 0) score += 15;
    else if (trend < budgetTotal * 0.1) score += 7;

    // Goal progress (15 points)
    const goalProgress = progressToGoal;
    if (goalProgress >= 0.8) score += 15;
    else if (goalProgress >= 0.5) score += 10;
    else if (goalProgress >= 0.25) score += 5;

    return Math.min(100, Math.max(0, score));
  }, [spentThisMonth, budgetTotal, spentByCat, spentLastMonth, progressToGoal]);

  return (
    <Paper sx={{
      p: 4,
      borderRadius: 4,
      background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #ec4899 100%)',
      color: 'white',
      position: 'relative',
      overflow: 'hidden',
      transition: 'transform 0.3s ease, box-shadow 0.3s ease',
      '&:hover': {
        transform: 'translateY(-5px)',
        boxShadow: '0 25px 50px rgba(99,102,241,0.3)'
      },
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
      <div style={{ position: 'relative', zIndex: 1 }}>
        {/* Header with AI Brain Icon */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FaBrain style={{ color: 'white', fontSize: 24 }} />
          </div>
          <div>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Financial Advisor</Typography>
            <Typography variant="body2" sx={{ opacity: 0.8 }}>Personalized insights powered by advanced analytics</Typography>
          </div>
        </div>

        <Grid container spacing={4}>
          {/* Financial Score & Overview */}
          <Grid item xs={12} md={4}>
            <Grid container spacing={2}>
              {/* Financial Health Score */}
              <Grid item xs={12}>
                <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)', textAlign: 'center' }} elevation={0}>
                  <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Financial Health Score</Typography>
                  <Box sx={{
                    width: 120,
                    height: 120,
                    borderRadius: '50%',
                    background: `conic-gradient(#10b981 0% ${financialScore}%, rgba(255,255,255,0.2) ${financialScore}% 100%)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px',
                    position: 'relative'
                  }}>
                    <Box sx={{
                      width: 100,
                      height: 100,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Typography variant="h3" sx={{ fontWeight: 700, color: 'white' }}>
                        {financialScore}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>
                    {financialScore >= 80 ? 'Excellent! 🏆' :
                     financialScore >= 60 ? 'Good Progress 📈' :
                     financialScore >= 40 ? 'Needs Attention ⚠️' : 'Critical Review 🚨'}
                  </Typography>
                </Paper>
              </Grid>

              {/* Quick Stats */}
              <Grid item xs={12}>
                <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)' }} elevation={0}>
                  <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Quick Stats</Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ opacity: 0.8 }}>This Month</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(spentThisMonth)}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ opacity: 0.8 }}>vs Last Month</Typography>
                      <Typography variant="h6" sx={{
                        fontWeight: 700,
                        color: spentThisMonth >= spentLastMonth ? '#ef4444' : '#10b981'
                      }}>
                        {spentThisMonth >= spentLastMonth ? '+' : ''}
                        {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(spentThisMonth - spentLastMonth)}
                      </Typography>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>
            </Grid>
          </Grid>

          {/* AI Advice Feed */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)', height: '100%' }} elevation={0}>
              <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Financial Advice</Typography>

              <Box sx={{ maxHeight: 400, overflow: 'auto' }}>
                {aiAdvice.slice(0, 6).map((advice, index) => {
                  const IconComponent = advice.icon;
                  return (
                    <Paper key={index} sx={{
                      p: 2,
                      mb: 2,
                      background: 'rgba(255,255,255,0.05)',
                      borderRadius: 2,
                      border: '1px solid rgba(255,255,255,0.1)',
                      transition: 'transform 0.2s ease',
                      '&:hover': { transform: 'translateX(5px)' }
                    }} elevation={0}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                        <Avatar sx={{
                          bgcolor: advice.type === 'critical' ? '#ef4444' :
                                  advice.type === 'warning' ? '#f59e0b' :
                                  advice.type === 'positive' ? '#10b981' : '#6366f1',
                          width: 32,
                          height: 32
                        }}>
                          <IconComponent style={{ fontSize: 16 }} />
                        </Avatar>
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                            {advice.title}
                          </Typography>
                          <Typography variant="body2" sx={{ opacity: 0.9, lineHeight: 1.4 }}>
                            {advice.message}
                          </Typography>
                          <Box sx={{ mt: 1, display: 'flex', gap: 1, alignItems: 'center' }}>
                            <Chip
                              size="small"
                              label={advice.category.replace('_', ' ')}
                              sx={{
                                bgcolor: 'rgba(255,255,255,0.1)',
                                color: 'white',
                                fontSize: '0.7rem',
                                height: 20
                              }}
                            />
                            <Chip
                              size="small"
                              label={advice.impact}
                              sx={{
                                bgcolor: advice.impact === 'high' ? 'rgba(239,68,68,0.2)' :
                                       advice.impact === 'medium' ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)',
                                color: 'white',
                                fontSize: '0.7rem',
                                height: 20
                              }}
                            />
                          </Box>
                        </Box>
                      </Box>
                    </Paper>
                  );
                })}
              </Box>

              {aiAdvice.length === 0 && (
                <Box sx={{ textAlign: 'center', py: 4, opacity: 0.7 }}>
                  <Typography variant="h6">Analyzing your finances...</Typography>
                  <Typography variant="body2">Add more transactions to receive personalized AI advice</Typography>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Spending Trends Chart - Full Width */}
          <Grid item xs={12}>
            <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)' }} elevation={0}>
              <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Spending Trends Analysis</Typography>
              <div style={{ height: 300 }}>
                <Line
                  data={{
                    labels: monthlyTotals.map(m => m.label),
                    datasets: [{
                      label: 'Monthly Spending',
                      data: monthlyTotals.map(m => m.total),
                      borderColor: '#10b981',
                      backgroundColor: 'rgba(16,185,129,0.1)',
                      tension: 0.4,
                      fill: true,
                      pointBackgroundColor: '#10b981',
                      pointBorderColor: '#ffffff',
                      pointBorderWidth: 2,
                      pointRadius: 6,
                      pointHoverRadius: 8
                    }]
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        backgroundColor: 'rgba(0,0,0,0.9)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        callbacks: {
                          label: function(context) {
                            return `Spent: ₱${context.parsed.y.toLocaleString()}`;
                          }
                        }
                      }
                    },
                    scales: {
                      x: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: 'rgba(255,255,255,0.8)' } },
                      y: {
                        grid: { color: 'rgba(255,255,255,0.1)' },
                        ticks: {
                          color: 'rgba(255,255,255,0.8)',
                          callback: function(value) {
                            return '₱' + value.toLocaleString();
                          }
                        }
                      }
                    }
                  }}
                />
              </div>
            </Paper>
          </Grid>
        </Grid>
      </div>
    </Paper>
  );
};

export default SmartInsights;
