import React, { useMemo, useState } from 'react';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import InputAdornment from '@mui/material/InputAdornment';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js';
import { FaPesoSign, FaBullseye, FaChartLine, FaLightbulb, FaCoins, FaCalculator } from 'react-icons/fa6';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

// props: budgetTotal, budgetSpent, setBudgetTotal
const BudgetPlanner = ({ budgetTotal, budgetSpent, setBudgetTotal }) => {
  const [showChart, setShowChart] = useState(true);
  const [savingsGoal, setSavingsGoal] = useState('');
  const [monthlySavings, setMonthlySavings] = useState('');
  const [savingsTimeframe, setSavingsTimeframe] = useState('6'); // months
  const [emergencyFund, setEmergencyFund] = useState('');
  const [retirementGoal, setRetirementGoal] = useState('');
  const [debtPayment, setDebtPayment] = useState('');

  // Calculate financial insights
  const financialInsights = useMemo(() => {
    const totalSpent = budgetSpent || 0;
    const totalBudget = budgetTotal || 1;
    const remaining = totalBudget - totalSpent;
    const savingsPotential = Math.max(0, remaining);
    const recommendedSavings = totalBudget * 0.2; // 20% rule

    const emergencyMonths = emergencyFund ? Math.ceil((Number(emergencyFund) * 6) / totalBudget) : 0; // 6 months worth
    const debtPayoffMonths = debtPayment && Number(debtPayment) > 0 ? Math.ceil((Number(debtPayment) / savingsPotential)) : 0;

    return {
      potentialMonthlySavings: savingsPotential,
      recommendedSavings,
      currentSavingsRate: totalBudget > 0 ? (remaining / totalBudget) * 100 : 0,
      emergencyFundMonths: emergencyMonths,
      debtPayoffMonths: debtPayoffMonths,
      netIncome: totalBudget - totalSpent,
      savingsGap: Math.max(0, recommendedSavings - savingsPotential)
    };
  }, [budgetSpent, budgetTotal, emergencyFund, debtPayment]);

  // Prepare savings projection chart
  const savingsChartData = useMemo(() => {
    const goal = Number(savingsGoal) || 0;
    const monthlySave = Number(monthlySavings) || 0;
    const months = Number(savingsTimeframe) || 6;

    if (goal > 0 && monthlySave > 0) {
      const labels = [];
      const projected = [];
      const actual = [];

      for (let i = 0; i <= months; i++) {
        labels.push(`Month ${i}`);
        projected.push(i * monthlySave);
        actual.push(Math.min(goal, i * monthlySave));
      }

      return {
        labels,
        datasets: [
          {
            label: 'Projected Savings',
            data: projected,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderWidth: 2,
            fill: true,
            tension: 0.4
          },
          {
            label: 'Goal Target',
            data: Array(months + 1).fill(goal),
            borderColor: '#f59e0b',
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            pointRadius: 0
          }
        ]
      };
    }

    return null;
  }, [savingsGoal, monthlySavings, savingsTimeframe]);

  return (
    <Paper sx={{
      p: 4,
      borderRadius: 4,
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)',
      color: 'white',
      position: 'relative',
      overflow: 'hidden',
      transition: 'transform 0.3s ease, box-shadow 0.3s ease',
      '&:hover': {
        transform: 'translateY(-5px)',
        boxShadow: '0 25px 50px rgba(102,126,234,0.3)'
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FaPesoSign style={{ color: 'white', fontSize: 24 }} />
            </div>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Enhanced Budget Planner</Typography>
          </div>
          <Button
            variant="outlined"
            size="small"
            onClick={() => setShowChart(!showChart)}
            sx={{
              borderRadius: 3,
              textTransform: 'none',
              fontWeight: 600,
              borderColor: 'rgba(255,255,255,0.3)',
              color: 'white',
              '&:hover': {
                backgroundColor: 'rgba(255,255,255,0.1)',
                borderColor: 'rgba(255,255,255,0.5)'
              }
            }}
          >
            {showChart ? 'Hide Chart' : 'Show Chart'}
          </Button>
        </div>

        <Grid container spacing={4}>
          {/* Main Budget Info */}
          <Grid item xs={12} md={showChart ? 6 : 8}>
            <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)' }} elevation={0}>
              <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Budget Overview</Typography>
              <Grid container spacing={3}>
                <Grid item xs={6}>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>Monthly Budget</Typography>
                  <TextField
                    type="number"
                    value={budgetTotal}
                    onChange={(e) => setBudgetTotal(Math.max(0, Number(e.target.value || 0)))}
                    size="small"
                    sx={{
                      mt: 1,
                      '& .MuiOutlinedInput-root': {
                        backgroundColor: 'rgba(255,255,255,0.9)',
                        borderRadius: 2,
                        '& fieldset': { border: 'none' }
                      }
                    }}
                    InputProps={{ startAdornment: <InputAdornment position="start">₱</InputAdornment> }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>Spent So Far</Typography>
                  <Typography variant="h5" sx={{ mt: 1, fontWeight: 700 }}>
                    ₱{Number(budgetSpent || 0).toFixed(2)}
                  </Typography>
                </Grid>
              </Grid>

              <Box sx={{ mt: 3 }}>
                <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>Budget Progress</Typography>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(100, ((budgetSpent || 0) / Math.max(1, budgetTotal)) * 100)}
                  sx={{
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    '& .MuiLinearProgress-bar': {
                      backgroundColor: (budgetSpent || 0) > budgetTotal ? '#ef4444' :
                                     (budgetSpent || 0) > budgetTotal * 0.75 ? '#f59e0b' : '#10b981'
                    }
                  }}
                />
                <Typography variant="caption" sx={{ mt: 1, display: 'block', opacity: 0.7 }}>
                  {(((budgetSpent || 0) / Math.max(1, budgetTotal)) * 100).toFixed(1)}% used
                </Typography>
              </Box>
            </Paper>
          </Grid>

          {/* Savings Projection Chart */}
          {showChart && savingsChartData && (
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)', height: '100%' }} elevation={0}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                  <FaChartLine style={{ color: '#10b981', fontSize: 20 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>Savings Projection</Typography>
                </Box>
                <Box sx={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Line
                    data={savingsChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: {
                          grid: { color: 'rgba(255,255,255,0.1)' },
                          ticks: { color: 'rgba(255,255,255,0.8)' }
                        },
                        y: {
                          grid: { color: 'rgba(255,255,255,0.1)' },
                          ticks: {
                            color: 'rgba(255,255,255,0.8)',
                            callback: function(value) {
                              return '₱' + value.toLocaleString();
                            }
                          }
                        }
                      },
                      plugins: {
                        legend: {
                          labels: { color: 'white' }
                        },
                        tooltip: {
                          backgroundColor: 'rgba(0,0,0,0.9)',
                          titleColor: '#fff',
                          bodyColor: '#fff',
                          callbacks: {
                            label: function(context) {
                              return `${context.dataset.label}: ₱${context.parsed.y.toLocaleString()}`;
                            }
                          }
                        }
                      }
                    }}
                  />
                </Box>
              </Paper>
            </Grid>
          )}

          {/* Financial Goals & Insights */}
          <Grid item xs={12}>
            <Grid container spacing={3}>
              {/* Savings Goal Setting */}
              <Grid item xs={12} md={6}>
                <Paper sx={{ p: 3, background: 'rgba(255,255,255,0.1)', borderRadius: 3, border: '1px solid rgba(255,255,255,0.2)' }} elevation={0}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                    <FaBullseye style={{ color: '#f59e0b', fontSize: 20 }} />
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>Savings Goals</Typography>
                  </Box>

                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>Target Amount</Typography>
                      <TextField
                        type="number"
                        placeholder="e.g. 50000"
                        value={savingsGoal}
                        onChange={(e) => setSavingsGoal(e.target.value)}
                        size="small"
                        fullWidth
                        InputProps={{ startAdornment: <InputAdornment position="start">₱</InputAdornment> }}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            backgroundColor: 'rgba(255,255,255,0.9)',
                            borderRadius: 2,
                            '& fieldset': { border: 'none' }
                          }
                        }}
                      />
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>Monthly Savings</Typography>
                      <TextField
                        type="number"
                        placeholder="e.g. 2000"
                        value={monthlySavings}
                        onChange={(e) => setMonthlySavings(e.target.value)}
                        size="small"
                        fullWidth
                        InputProps={{ startAdornment: <InputAdornment position="start">₱</InputAdornment> }}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            backgroundColor: 'rgba(255,255,255,0.9)',
                            borderRadius: 2,
                            '& fieldset': { border: 'none' }
                          }
                        }}
                      />
                    </Grid>
                  </Grid>

                  <Box sx={{ mt: 2 }}>
                    <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>Time Frame</Typography>
                    <Select
                      value={savingsTimeframe}
                      onChange={(e) => setSavingsTimeframe(e.target.value)}
                      size="small"
                      fullWidth
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: 'rgba(255,255,255,0.9)',
                          borderRadius: 2,
                          '& fieldset': { border: 'none' }
                        }
                      }}
                    >
                      <MenuItem value="3">3 Months</MenuItem>
                      <MenuItem value="6">6 Months</MenuItem>
                      <MenuItem value="12">1 Year</MenuItem>
                      <MenuItem value="24">2 Years</MenuItem>
                    </Select>
                  </Box>

                  {Number(savingsGoal) > 0 && Number(monthlySavings) > 0 && (
                    <Box sx={{ mt: 3, p: 2, background: 'rgba(245,158,11,0.1)', borderRadius: 2, border: '1px solid rgba(245,158,11,0.3)' }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: '#f59e0b', mb: 1 }}>
                        Goal Progress
                      </Typography>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>
                        You'll reach ₱{Number(savingsGoal).toLocaleString()} in {savingsTimeframe} months by saving ₱{Number(monthlySavings).toLocaleString()} monthly.
                      </Typography>
                    </Box>
                  )}
                </Paper>
              </Grid>

              {/* Financial Insights */}
              <Grid item xs={12} md={6}>
                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <Paper sx={{ p: 3, background: 'rgba(16,185,129,0.1)', borderRadius: 3, border: '1px solid rgba(16,185,129,0.3)' }} elevation={0}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                        <FaLightbulb style={{ color: '#10b981', fontSize: 24 }} />
                        <Typography variant="h6" sx={{ fontWeight: 600 }}>Savings Potential</Typography>
                      </Box>
                      <Typography variant="h4" sx={{ fontWeight: 700, color: '#10b981', mb: 1 }}>
                        ₱{financialInsights.potentialMonthlySavings.toFixed(2)}
                      </Typography>
                      <Typography variant="body2" sx={{ opacity: 0.8 }}>
                        Based on remaining budget this month
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid item xs={6}>
                    <Paper sx={{ p: 2, background: 'rgba(245,158,11,0.1)', borderRadius: 3, border: '1px solid rgba(245,158,11,0.3)', textAlign: 'center' }} elevation={0}>
                      <FaCoins style={{ color: '#f59e0b', fontSize: 20, mb: 1 }} />
                      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Recommended</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: '#f59e0b' }}>
                        ₱{financialInsights.recommendedSavings.toFixed(0)}
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid item xs={6}>
                    <Paper sx={{ p: 2, background: 'rgba(59,130,246,0.1)', borderRadius: 3, border: '1px solid rgba(59,130,246,0.3)', textAlign: 'center' }} elevation={0}>
                      <FaCalculator style={{ color: '#3b82f6', fontSize: 20, mb: 1 }} />
                      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Savings Rate</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: '#3b82f6' }}>
                        {financialInsights.currentSavingsRate.toFixed(0)}%
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        </Grid>
      </div>
    </Paper>
  );
};

export default BudgetPlanner;
