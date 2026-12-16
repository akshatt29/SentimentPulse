const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    format: {
      type: String,
      enum: ['pdf', 'csv'],
      required: true,
    },
    filters: {
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      sources: { type: [String], default: [] },
      brands: { type: [String], default: [] },
      sentiment: { type: String, default: '' },
    },
    summary: {
      totalPosts: { type: Number, default: 0 },
      positivePct: { type: Number, default: 0 },
      negativePct: { type: Number, default: 0 },
      neutralPct: { type: Number, default: 0 },
      mixedPct: { type: Number, default: 0 },
      topKeywords: { type: [String], default: [] },
    },
    fileName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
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

reportSchema.index({ user: 1, createdAt: -1 });
reportSchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model('Report', reportSchema);
