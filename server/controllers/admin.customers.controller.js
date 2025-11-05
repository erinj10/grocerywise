import UserModel from '../models/user.model.js';

// Admin: list customers with pagination, search, filter
export async function listCustomers(req, res) {
  try {
    // require admin role
    if (req.userRole !== 'admin') return res.status(403).json({ message: 'Forbidden', error: true });

    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = Math.min(200, Number(req.query.perPage) || 20);
    const q = (req.query.q || '').trim();
    const roleFilter = req.query.role || null;
    const status = req.query.status || null;

    const filter = {};
    // Only non-admin customers by default
    filter.role = { $ne: 'admin' };

    if (roleFilter) filter.role = roleFilter;
    if (status) filter.status = status;
    if (q) {
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { email: new RegExp(q, 'i') },
        { phone: new RegExp(q, 'i') },
      ];
    }

    const total = await UserModel.countDocuments(filter);
    const data = await UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * perPage)
      .limit(perPage)
      .select('-password -access_token -refresh_token -otp -otpExpiry -resetSource -resetSourceExpiry -lastResetRequest -lastPasswordChange')
      .lean();

    return res.json({ data, meta: { page, perPage, total } });
  } catch (err) {
    console.error('admin.listCustomers error', err && (err.message || err));
    return res.status(500).json({ message: 'Internal server error', error: true });
  }
}

export async function getCustomerById(req, res) {
  try {
    if (req.userRole !== 'admin') return res.status(403).json({ message: 'Forbidden', error: true });
    const id = req.params.id;
    const user = await UserModel.findById(id).select('-password -access_token -refresh_token -otp -otpExpiry').lean();
    if (!user) return res.status(404).json({ message: 'Customer not found', error: true });
    return res.json({ data: user });
  } catch (err) {
    console.error('admin.getCustomerById error', err && (err.message || err));
    return res.status(500).json({ message: 'Internal server error', error: true });
  }
}

export async function updateCustomerById(req, res) {
  try {
    if (req.userRole !== 'admin') return res.status(403).json({ message: 'Forbidden', error: true });
    const id = req.params.id;
    const payload = { ...req.body };
    // Disallow changing password from this endpoint
    delete payload.password;
    // sanitize fields
    const allowed = ['name', 'firstName', 'lastName', 'email', 'phone', 'address', 'role', 'status', 'avatar', 'banner', 'dateofBirth'];
    const update = {};
    allowed.forEach(k => { if (payload[k] !== undefined) update[k] = payload[k]; });
    const updated = await UserModel.findByIdAndUpdate(id, update, { new: true }).select('-password -access_token -refresh_token -otp -otpExpiry').lean();
    if (!updated) return res.status(404).json({ message: 'Customer not found', error: true });
    return res.json({ data: updated });
  } catch (err) {
    console.error('admin.updateCustomerById error', err && (err.message || err));
    return res.status(500).json({ message: 'Internal server error', error: true });
  }
}

export async function deleteCustomerById(req, res) {
  try {
    if (req.userRole !== 'admin') return res.status(403).json({ message: 'Forbidden', error: true });
    const id = req.params.id;
    // Soft-delete: set status to Deleted
    const updated = await UserModel.findByIdAndUpdate(id, { status: 'Deleted' }, { new: true }).select('-password').lean();
    if (!updated) return res.status(404).json({ message: 'Customer not found', error: true });
    return res.json({ data: updated });
  } catch (err) {
    console.error('admin.deleteCustomerById error', err && (err.message || err));
    return res.status(500).json({ message: 'Internal server error', error: true });
  }
}
