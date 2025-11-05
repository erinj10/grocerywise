import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { FaShoppingBag, FaTruck, FaCheckCircle, FaTimesCircle, FaMapMarkerAlt, FaCreditCard, FaArrowLeft, FaShare, FaPrint, FaPhone, FaEnvelope } from 'react-icons/fa';
import { BsCalendarCheck, BsBoxSeam, BsCheck2Circle, BsXCircle, BsArrowRight } from 'react-icons/bs';
import { MdLocalShipping, MdPayment } from 'react-icons/md';

const OrderDetail = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const base = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending': return <FaTimesCircle className="text-yellow-500" />;
      case 'processing': return <FaTruck className="text-blue-500" />;
      case 'shipped': return <MdLocalShipping className="text-blue-500" />;
      case 'delivered': return <FaCheckCircle className="text-green-500" />;
      case 'cancelled': return <FaTimesCircle className="text-red-500" />;
      default: return <FaShoppingBag className="text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'processing': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'shipped': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'delivered': return 'bg-green-100 text-green-800 border-green-200';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getOrderTimeline = (status, createdAt) => {
    const steps = [
      { status: 'pending', label: 'Order Placed', icon: FaShoppingBag, date: createdAt },
      { status: 'processing', label: 'Processing', icon: BsBoxSeam, date: null },
      { status: 'shipped', label: 'Shipped', icon: MdLocalShipping, date: null },
      { status: 'delivered', label: 'Delivered', icon: BsCheck2Circle, date: null }
    ];

    const currentStepIndex = steps.findIndex(step => step.status === status?.toLowerCase());

    return steps.map((step, index) => ({
      ...step,
      completed: index <= currentStepIndex,
      current: index === currentStepIndex
    }));
  };

  useEffect(() => {
    let mounted = true;
    const fetchOrder = async () => {
      setLoading(true);
      try {
        const headers = {};
        try {
          // try to read token from stored app.user object or common keys
          const raw = localStorage.getItem('app.user');
          if (raw) {
            const parsed = JSON.parse(raw);
            const token = parsed?.token || parsed?.accessToken || parsed?.accesstoken || null;
            if (token) headers.Authorization = `Bearer ${token}`;
          } else {
            // sometimes token is stored as plain 'token' or 'accessToken'
            const t1 = localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('app.token');
            if (t1) headers.Authorization = `Bearer ${t1}`;
          }
        } catch (e) { /* ignore parse errors */ }

        const res = await fetch(`${base}/api/orders/${encodeURIComponent(id)}`, { credentials: 'include', headers });
        if (!mounted) return;
        if (!res.ok) {
          // if unauthorized, explicitly log for debugging
          if (res.status === 401) console.warn('OrderDetail: unauthorized when fetching order', id);
          return setOrder(null);
        }
        const d = await res.json();
        setOrder(d?.data || null);
      } catch (e) {
        console.error('Failed to fetch order', e);
        setOrder(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    if (id) fetchOrder();
    return () => { mounted = false; };
  }, [id]);

  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen flex items-center justify-center bg-gray-50"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full"
        />
        <Typography className="ml-4 text-gray-600 font-medium">Loading order details...</Typography>
      </motion.div>
    );
  }

  if (!order) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="min-h-screen flex flex-col items-center justify-center bg-gray-50"
      >
        <FaShoppingBag className="text-6xl text-gray-300 mb-4" />
        <Typography variant="h5" className="text-gray-500 mb-2">Order Not Found</Typography>
        <Typography className="text-gray-400 text-center">The order you're looking for doesn't exist or has been removed.</Typography>
        <Link to="/myAccount/purchases" className="mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
          Back to Orders
        </Link>
      </motion.div>
    );
  }

  const timeline = getOrderTimeline(order.orderStatus, order.createdAt);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="min-h-screen bg-gray-50 py-8"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-8"
        >
          <Link to="/myAccount/purchases" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors mb-4">
            <FaArrowLeft />
            Back to Orders
          </Link>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Order Details</h1>
              <p className="text-gray-600 mt-1">Order #{order.orderNumber || order.orderId}</p>
            </div>
            <div className="flex gap-3">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
              >
                <FaShare />
                Share
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
              >
                <FaPrint />
                Print
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Order Status & Timeline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              {getStatusIcon(order.orderStatus)}
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Order Status</h2>
                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(order.orderStatus)}`}>
                  {order.orderStatus?.charAt(0).toUpperCase() + order.orderStatus?.slice(1)}
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Placed on</p>
              <p className="font-medium text-gray-900">{new Date(order.createdAt).toLocaleDateString()}</p>
              <p className="text-sm text-gray-500">{new Date(order.createdAt).toLocaleTimeString()}</p>
            </div>
          </div>

          {/* Timeline */}
          <div className="relative">
            <div className="flex items-center justify-between">
              {timeline.map((step, index) => (
                <motion.div
                  key={step.status}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                  className="flex flex-col items-center flex-1"
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 ${
                    step.completed ? 'bg-blue-500 border-blue-500' : 'bg-white border-gray-300'
                  } ${step.current ? 'ring-4 ring-blue-100' : ''}`}>
                    <step.icon className={`text-lg ${step.completed ? 'text-white' : 'text-gray-400'}`} />
                  </div>
                  <p className={`text-sm font-medium mt-2 ${step.completed ? 'text-blue-600' : 'text-gray-500'}`}>
                    {step.label}
                  </p>
                  {step.date && (
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(step.date).toLocaleDateString()}
                    </p>
                  )}
                  {index < timeline.length - 1 && (
                    <div className={`absolute top-6 left-1/2 w-full h-0.5 ${
                      step.completed ? 'bg-blue-500' : 'bg-gray-300'
                    }`} style={{ transform: 'translateX(50%)', zIndex: -1 }} />
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Order Items */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="lg:col-span-2"
          >
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-3">
                <BsBoxSeam className="text-blue-500" />
                Order Items
              </h3>
              <div className="space-y-4">
                <AnimatePresence>
                  {order.items && order.items.length > 0 ? order.items.map((item, index) => (
                    <motion.div
                      key={item.productId || item.name}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <motion.img
                        src={item.image || ''}
                        alt={item.name}
                        className="w-16 h-16 object-cover rounded-lg shadow-sm"
                        whileHover={{ scale: 1.1 }}
                      />
                      <div className="flex-1">
                        <Link
                          to={`/product/${item.productId}`}
                          className="text-lg font-semibold text-blue-600 hover:text-blue-800 transition-colors"
                        >
                          {item.name}
                        </Link>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                          <span>Qty: {item.qty}</span>
                          <span>•</span>
                          <span>{item.price ? `₱${item.price}` : '-'}</span>
                          <span>•</span>
                          <span className="font-medium text-green-600">
                            ₱{(item.price * item.qty).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )) : (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center py-8"
                    >
                      <BsBoxSeam className="mx-auto text-4xl text-gray-300 mb-2" />
                      <p className="text-gray-500">No items in this order</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>

          {/* Order Summary & Details */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="space-y-6"
          >

            {/* Order Summary */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
              >
                <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-3">
                  <MdPayment className="text-green-500" />
                  Order Summary
                </h3>
                <div className="space-y-3">
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                    className="flex justify-between"
                  >
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-medium">₱{order.subtotal || order.totalAmount || '0.00'}</span>
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                    className="flex justify-between"
                  >
                    <span className="text-gray-600">Shipping</span>
                    <span className="font-medium">₱{order.shippingCost || '0.00'}</span>
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.3 }}
                    className="flex justify-between"
                  >
                    <span className="text-gray-600">Tax</span>
                    <span className="font-medium">₱{order.tax || '0.00'}</span>
                  </motion.div>
                  <motion.hr
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.4, delay: 0.4 }}
                    className="my-3 origin-left"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, delay: 0.5 }}
                    className="flex justify-between text-lg font-bold"
                  >
                    <span className="text-gray-900">Total</span>
                    <span className="text-green-600">₱{order.totalAmount || '0.00'}</span>
                  </motion.div>
                </div>
              </motion.div>

            {/* Shipping Address */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
            >
              <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-3">
                <FaMapMarkerAlt className="text-red-500" />
                Shipping Address
              </h3>
              {order.shippingAddress ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4, delay: 0.2 }}
                  className="space-y-3"
                >
                  <motion.p
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.3 }}
                    className="font-medium text-gray-900"
                  >
                    {order.shippingAddress.name}
                  </motion.p>
                  <motion.p
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.4 }}
                    className="text-gray-600 text-sm leading-relaxed"
                  >
                    {order.shippingAddress.full}
                  </motion.p>
                  {order.shippingAddress.phone && (
                    <motion.p
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.5 }}
                      className="text-gray-600 text-sm flex items-center gap-2"
                    >
                      <FaPhone className="text-gray-400" />
                      {order.shippingAddress.phone}
                    </motion.p>
                  )}
                  {order.shippingAddress.email && (
                    <motion.p
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.6 }}
                      className="text-gray-600 text-sm flex items-center gap-2"
                    >
                      <FaEnvelope className="text-gray-400" />
                      {order.shippingAddress.email}
                    </motion.p>
                  )}
                </motion.div>
              ) : (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.2 }}
                  className="text-gray-500 text-sm"
                >
                  No shipping address available
                </motion.p>
              )}
            </motion.div>

            {/* Payment Information */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
            >
              <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-3">
                <FaCreditCard className="text-blue-500" />
                Payment Information
              </h3>
              <div className="space-y-3">
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.3 }}
                  className="flex justify-between items-center"
                >
                  <span className="text-gray-600">Payment Method</span>
                  <motion.span
                    whileHover={{ scale: 1.05 }}
                    className="font-medium px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                  >
                    {order.paymentMethod || 'Not specified'}
                  </motion.span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.4 }}
                  className="flex justify-between items-center"
                >
                  <span className="text-gray-600">Payment Status</span>
                  <motion.span
                    whileHover={{ scale: 1.05 }}
                    className={`font-medium px-3 py-1 rounded-full text-sm ${
                      order.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                      order.paymentStatus === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}
                  >
                    {order.paymentStatus || 'Unknown'}
                  </motion.span>
                </motion.div>
                {order.transactionId && (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.5 }}
                    className="flex justify-between items-center"
                  >
                    <span className="text-gray-600">Transaction ID</span>
                    <motion.span
                      whileHover={{ scale: 1.05 }}
                      className="font-mono text-sm text-gray-800 bg-gray-100 px-2 py-1 rounded cursor-pointer"
                    >
                      {order.transactionId}
                    </motion.span>
                  </motion.div>
                )}
              </div>
            </motion.div>

            {/* Order Tracking Animation */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
            >
              <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-3">
                <FaTruck className="text-purple-500" />
                Live Tracking
              </h3>
              <div className="relative">
                {/* Tracking Animation Container */}
                <div className="h-32 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg relative overflow-hidden">
                  {/* Animated truck */}
                  <motion.div
                    animate={{
                      x: order.orderStatus === 'delivered' ? [0, 250, 250] : [0, 150, 150],
                      y: [0, -5, 0]
                    }}
                    transition={{
                      duration: order.orderStatus === 'delivered' ? 4 : 2,
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                    className="absolute top-8 text-2xl"
                  >
                    🚚
                  </motion.div>

                  {/* Road/path */}
                  <div className="absolute bottom-4 left-0 right-0 h-1 bg-gray-300 rounded"></div>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{
                      width: order.orderStatus === 'delivered' ? '100%' :
                             order.orderStatus === 'shipped' ? '75%' :
                             order.orderStatus === 'processing' ? '50%' : '25%'
                    }}
                    transition={{ duration: 1.5, delay: 0.5 }}
                    className="absolute bottom-4 left-0 h-1 bg-gradient-to-r from-blue-500 to-purple-500 rounded"
                  ></motion.div>

                  {/* Location markers */}
                  <div className="absolute bottom-8 left-4 text-xs text-gray-600">📍 Origin</div>
                  <div className="absolute bottom-8 right-4 text-xs text-gray-600">📍 Destination</div>
                </div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.8 }}
                  className="mt-4 text-center"
                >
                  <p className="text-sm text-gray-600 mb-2">
                    {order.orderStatus === 'delivered' ? 'Package delivered successfully! 🎉' :
                     order.orderStatus === 'shipped' ? 'Package is on the way!' :
                     order.orderStatus === 'processing' ? 'Preparing your order...' :
                     'Order received and confirmed'}
                  </p>
                  <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                    <BsArrowRight className="text-blue-500" />
                    <span>Estimated delivery: {order.estimatedDelivery || 'TBD'}</span>
                  </div>
                </motion.div>
              </div>
            </motion.div>

          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};

export default OrderDetail;
