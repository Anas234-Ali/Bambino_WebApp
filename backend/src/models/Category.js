import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    nameEn: { type: String, trim: true, default: '', maxlength: 120 },
    description: { type: String, trim: true, default: '', maxlength: 600 },
    descriptionEn: { type: String, trim: true, default: '', maxlength: 600 },
    image: { type: String, trim: true, default: '' },
    parentId: { type: String, default: null },
    visible: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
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

categorySchema.index({ visible: 1, order: 1 });

export const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);
