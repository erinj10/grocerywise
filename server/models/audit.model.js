import mongoose from 'mongoose';

const AuditSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  ip: { type: String },
  userAgent: { type: String },
  meta: { type: Object },
  createdAt: { type: Date, default: Date.now }
});

const AuditModel = mongoose.models.Audit || mongoose.model('Audit', AuditSchema);
export default AuditModel;
