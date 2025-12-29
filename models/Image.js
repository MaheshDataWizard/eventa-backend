import mongoose from "mongoose";

const imageSchema = new mongoose.Schema({
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    required: true,
    index: true
  },
  photographerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  filename: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  size: {
    type: Number,
    required: true
  },
  r2Key: {
    type: String,
    required: true,
    unique: true
  },
  r2Url: {
    type: String,
    required: true
  },
  cdnUrl: {
    type: String,
    required: true
  },
  width: {
    type: Number
  },
  height: {
    type: Number
  },
  uploadStatus: {
    type: String,
    enum: ['pending', 'uploading', 'completed', 'failed'],
    default: 'pending'
  },
  uploadAttempts: {
    type: Number,
    default: 0
  },
  lastError: {
    type: String
  },
   faces: [
    {
      embedding: {
        type: [Number], 
        required: true
      }
    }
  ],
  faceProcessed: {
    type: Boolean,
    default: false,
    index: true
  }
}, {
  timestamps: true,
  indexes: [
    { eventId: 1, createdAt: -1 },
    { photographerId: 1, createdAt: -1 },
    { uploadStatus: 1 }
  ]
});

// Virtual for public URL
imageSchema.virtual('publicUrl').get(function() {
  return this.cdnUrl;
});

// Method to mark as completed
imageSchema.methods.markCompleted = function() {
  this.uploadStatus = 'completed';
  this.lastError = null;
  return this.save();
};

// Method to mark as failed
imageSchema.methods.markFailed = function(error) {
  this.uploadStatus = 'failed';
  this.lastError = error;
  this.uploadAttempts += 1;
  return this.save();
};

// Static method to get upload stats for an event
imageSchema.statics.getEventStats = async function(eventId) {
  return this.aggregate([
    { $match: { eventId: mongoose.Types.ObjectId(eventId) } },
    {
      $group: {
        _id: '$uploadStatus',
        count: { $sum: 1 },
        totalSize: { $sum: '$size' }
      }
    }
  ]);
};

const Image = mongoose.model("Image", imageSchema);
export default Image;