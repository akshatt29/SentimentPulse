const mongoose = require('mongoose');

const aspectSentimentSchema = new mongoose.Schema(
  {
    aspect: { type: String, required: true, trim: true },
    sentiment: {
      type: String,
      enum: ['Positive', 'Negative', 'Neutral', 'Mixed'],
      required: true,
    },
    confidence: { type: Number, min: 0, max: 1, default: 0.5 },
    snippet: { type: String, default: '' },
  },
  { _id: false }
);

const sentimentSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
      unique: true,
    },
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
    publishedAt: {
      type: Date,
      required: true,
    },
    cleanedText: {
      type: String,
      default: '',
    },
    language: {
      type: String,
      default: 'en',
    },
    sentiment: {
      type: String,
      enum: ['Positive', 'Negative', 'Neutral', 'Mixed'],
      required: true,
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    scores: {
      positive: { type: Number, min: 0, max: 1, default: 0 },
      negative: { type: Number, min: 0, max: 1, default: 0 },
      neutral: { type: Number, min: 0, max: 1, default: 0 },
    },
    dominantEmotion: {
      type: String,
      enum: ['joy', 'anger', 'sadness', 'fear', 'surprise', 'disgust', 'neutral'],
      default: 'neutral',
    },
    emotions: {
      joy: { type: Number, min: 0, max: 1, default: 0 },
      anger: { type: Number, min: 0, max: 1, default: 0 },
      sadness: { type: Number, min: 0, max: 1, default: 0 },
      fear: { type: Number, min: 0, max: 1, default: 0 },
      surprise: { type: Number, min: 0, max: 1, default: 0 },
      disgust: { type: Number, min: 0, max: 1, default: 0 },
    },
    keywords: {
      type: [String],
      default: [],
    },
    phrases: {
      type: [String],
      default: [],
    },
    hashtags: {
      type: [String],
      default: [],
    },
    aspects: {
      type: [aspectSentimentSchema],
      default: [],
    },
    spam: {
      isSpam: { type: Boolean, default: false },
      score: { type: Number, min: 0, max: 1, default: 0 },
      reasons: { type: [String], default: [] },
    },
    modelVersion: {
      type: String,
      default: '',
    },
    processingTimeMs: {
      type: Number,
      default: 0,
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

sentimentSchema.index({ project: 1, publishedAt: -1, sentiment: 1 });
sentimentSchema.index({ project: 1, brand: 1, sentiment: 1 });
sentimentSchema.index({ project: 1, product: 1, sentiment: 1 });
sentimentSchema.index({ project: 1, keywords: 1 });
sentimentSchema.index({ project: 1, hashtags: 1 });
sentimentSchema.index({ project: 1, dominantEmotion: 1 });
sentimentSchema.index({ project: 1, source: 1, sentiment: 1 });

module.exports = mongoose.model('Sentiment', sentimentSchema);
