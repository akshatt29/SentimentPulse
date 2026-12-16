const mongoose = require('mongoose');

const systemLogSchema = new mongoose.Schema(
  {
    level: {
      type: String,
      enum: ['info', 'warn', 'error'],
      default: 'info',
    },
    category: {
      type: String,
      enum: ['api', 'nlp', 'collector', 'auth', 'system'],
      default: 'system',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    endpoint: { type: String, default: '' },
    method: { type: String, default: '' },
    statusCode: { type: Number, default: 200 },
    durationMs: { type: Number, default: 0 },
    message: { type: String, required: true, trim: true },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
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

systemLogSchema.index({ createdAt: -1 });
systemLogSchema.index({ level: 1, category: 1, createdAt: -1 });

module.exports = mongoose.model('SystemLog', systemLogSchema);
