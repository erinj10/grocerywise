import { connectInMemory, closeInMemory } from './test-setup.js';
import mongoose from 'mongoose';
import OrderModel from '../models/order.model.js';
import { createOrderForUser } from '../controllers/order.controller.js';
import { createOrder } from '../controllers/paypal.controller.js';

describe('Order flows (COD & PayPal minimal checks)', () => {
  beforeAll(async () => {
    process.env.SECRET_KEY_ACCESS_TOKEN = 'test-secret';
    await connectInMemory();
  });

  afterAll(async () => {
    await closeInMemory();
  });

  afterEach(async () => {
    await OrderModel.deleteMany({});
  });

  test('createOrderForUser should persist COD order', async () => {
    const fakeReq = { userId: mongoose.Types.ObjectId().toString(), body: { totalAmount: 123.45, items: [{ productId: 'p1', name: 'Test', qty: 2, price: 10 }], paymentMethod: 'cod', shippingAddress: { name: 'John' } } };
    let status = 0; let jsonResp = null;
    const fakeRes = { status: (s) => { status = s; return fakeRes; }, json: (j) => { jsonResp = j; return j; } };

    await createOrderForUser(fakeReq, fakeRes);
    expect(status).toBe(201);
    expect(jsonResp?.data).toBeDefined();
    const saved = await OrderModel.findOne({ userId: fakeReq.userId }).lean();
    expect(saved).not.toBeNull();
    expect(saved.paymentMethod).toBe('cod');
    expect(Array.isArray(saved.items)).toBe(true);
  });

  test('paypal.createOrder responds with 400 when total missing', async () => {
    const fakeReq = { body: {} };
    let status = 0; let jsonResp = null;
    const fakeRes = { status: (s) => { status = s; return fakeRes; }, json: (j) => { jsonResp = j; return j; } };
    await createOrder(fakeReq, fakeRes);
    expect(status).toBe(400);
    expect(jsonResp).toHaveProperty('error');
  });
});
