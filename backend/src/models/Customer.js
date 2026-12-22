import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    phone: { type: String, required: true, trim: true, index: true, maxlength: 25 },
    email: { type: String, trim: true, lowercase: true, default: '' },
    governorate: { type: String, trim: true, default: '' },
    area: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['active', 'blocked'], default: 'active' },
    notes: { type: String, default: '', maxlength: 2000 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema);
