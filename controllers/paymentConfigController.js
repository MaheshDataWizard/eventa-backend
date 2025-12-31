import PaymentConfig from '../models/paymentConfigModel.js';
import User from '../models/userModel.js';
import bcrypt from 'bcryptjs';

export const savePaymentConfig = async (req, res) => {
  try {
    const userId = req.user.id; // Using userId consistently
    const { phonepeMerchantId, phonepeSaltKey, phonepeSaltIndex } = req.body;
    
    // Validate photographer role
    const user = await User.findById(req.user.id).select('role');
    
    if (!user || user.role !== 'photographer') {
      return res.status(403).json({
        success: false,
        message: 'Photographer access only'
      });
    }

    if (!phonepeMerchantId || !phonepeSaltKey) {
      return res.status(400).json({
        success: false,
        message: 'Merchant ID and Salt Key are required'
      });
    }

    // ✅ FIXED: Use userId consistently (not photographerId)
    let config = await PaymentConfig.findOne({ userId });
    
    if (config) {
      // Update existing
      config.phonepeMerchantId = phonepeMerchantId;
      config.phonepeSaltKey = phonepeSaltKey; // ✅ Will be hashed by pre-save hook
      config.phonepeSaltIndex = phonepeSaltIndex || '1';
      config.lastUpdated = new Date();
      await config.save();
    } else {
      // Create new
      config = new PaymentConfig({
        userId, // ✅ Matches schema field name
        phonepeMerchantId,
        phonepeSaltKey, // ✅ Will be hashed by pre-save hook
        phonepeSaltIndex: phonepeSaltIndex || '1'
      });
      console.log('New config created:', config);
      await config.save();
    }

    res.json({
      success: true,
      message: 'Payment credentials saved securely',
      config: {
        _id: config._id,
        phonepeMerchantId: config.phonepeMerchantId,
        phonepeSaltIndex: config.phonepeSaltIndex,
        isActive: config.isActive,
        lastUpdated: config.lastUpdated
      }
    });

  } catch (error) {
    console.error('Payment config save error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save payment credentials'
    });
  }
};

export const getPaymentConfig = async (req, res) => {
  try {
    // ✅ FIXED: Use userId consistently
    const config = await PaymentConfig.findOne({ userId: req.user.id })
      .select('phonepeMerchantId phonepeSaltIndex isActive lastUpdated');
    
    res.json({
      success: true,
      config: config || null
    });
  } catch (error) {
    console.error('Get payment config error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payment config'
    });
  }
};
