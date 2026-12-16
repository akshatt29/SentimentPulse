const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ['x', 'meta', 'youtube', 'csv', 'manual', 'demo'],
      required: true,
    },
    externalId: {
      type: String,
      trim: true,
      default: null,
      set: (v) => (v && String(v).trim() ? String(v).trim() : null),
    },
    contentHash: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      required: [true, 'Post text is required'],
      trim: true,
      maxlength: [5000, 'Post text cannot exceed 5000 characters'],
    },
    authorHandle: {
      type: String,
      trim: true,
      default: 'anonymous',
    },
    authorName: {
      type: String,
      trim: true,
      default: '',
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    product: {
      type: String,
      trim: true,
      default: '',
    },
    url: {
      type: String,
      trim: true,
      default: '',
    },
    languageHint: {
      type: String,
      trim: true,
      default: '',
    },
    metrics: {
      likes: { type: Number, default: 0, min: 0 },
      shares: { type: Number, default: 0, min: 0 },
      comments: { type: Number, default: 0, min: 0 },
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
    collectedAt: {
      type: Date,
      default: Date.now,
    },
    analysisStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    analysisError: {
      type: String,
      default: '',
    },
    isDemo: {
      type: Boolean,
      default: false,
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

postSchema.index({ project: 1, contentHash: 1 }, { unique: true });
postSchema.index(
  { project: 1, source: 1, externalId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalId: { $type: 'string' } },
  }
);
postSchema.index({ project: 1, publishedAt: -1 });
postSchema.index({ project: 1, source: 1, analysisStatus: 1 });
postSchema.index({ project: 1, brand: 1 });

module.exports = mongoose.model('Post', postSchema);
