import mongoose from 'mongoose';

const paymentConfigSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  phonepeMerchantId: {
    type: String,
    required: true,
    trim: true
  },
  phonepeSaltKey: {
    type: String,
    required: true
  },
  phonepeSaltIndex: {
    type: String,
    default: '1',
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

const PaymentConfig = mongoose.model('PaymentConfig', paymentConfigSchema);

export default PaymentConfig;
