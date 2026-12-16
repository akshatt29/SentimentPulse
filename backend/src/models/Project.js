const mongoose = require('mongoose');

const projectHistorySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    details: { type: String, default: '', trim: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [120, 'Project name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    keywords: {
      type: [String],
      default: [],
      set: (arr) => [...new Set((arr || []).map((v) => String(v).trim()).filter(Boolean))],
    },
    hashtags: {
      type: [String],
      default: [],
      set: (arr) =>
        [
          ...new Set(
            (arr || [])
              .map((v) => String(v).trim())
              .filter(Boolean)
              .map((v) => (v.startsWith('#') ? v : `#${v}`))
          ),
        ],
    },
    brands: {
      type: [String],
      default: [],
      set: (arr) => [...new Set((arr || []).map((v) => String(v).trim()).filter(Boolean))],
    },
    products: {
      type: [String],
      default: [],
      set: (arr) => [...new Set((arr || []).map((v) => String(v).trim()).filter(Boolean))],
    },
    sources: {
      type: [String],
      enum: ['x', 'meta', 'youtube', 'csv', 'manual', 'demo'],
      default: ['csv', 'manual', 'demo'],
    },
    collectionIntervalMinutes: {
      type: Number,
      min: [1, 'Collection interval must be at least 1 minute'],
      max: [1440, 'Collection interval cannot exceed 1440 minutes'],
      default: 15,
    },
    alertConfig: {
      negativeThresholdPercent: { type: Number, min: 1, max: 100, default: 40 },
      minPostsForAlert: { type: Number, min: 1, default: 10 },
      trendingKeywordMinCount: { type: Number, min: 2, default: 5 },
      enableRealTimeAlerts: { type: Boolean, default: true },
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'archived'],
      default: 'active',
    },
    isDemoMode: {
      type: Boolean,
      default: false,
    },
    collectionStatus: {
      state: {
        type: String,
        enum: ['idle', 'running', 'error'],
        default: 'idle',
      },
      lastRunAt: { type: Date, default: null },
      lastSuccessAt: { type: Date, default: null },
      lastError: { type: String, default: '' },
      totalRuns: { type: Number, default: 0 },
      totalCollected: { type: Number, default: 0 },
    },
    history: {
      type: [projectHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.index({ owner: 1, createdAt: -1 });
projectSchema.index({ status: 1 });

module.exports = mongoose.model('Project', projectSchema);
