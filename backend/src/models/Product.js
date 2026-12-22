import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    type: { type: String, trim: true, default: 'اللون' },
    typeEn: { type: String, trim: true, default: 'Color' },
    label: { type: String, required: true, trim: true },
    labelEn: { type: String, trim: true, default: '' },
    colorHex: { type: String, trim: true, default: '#FF1493' },
    image: { type: String, trim: true, default: '' },
    price: { type: Number, min: 0, default: null },
    stock: { type: Number, min: 0, default: 0 },
    sku: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true, trim: true, lowercase: true },
    sku: { type: String, trim: true, uppercase: true, unique: true, sparse: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    nameEn: { type: String, trim: true, default: '', maxlength: 200 },
    description: { type: String, trim: true, default: '', maxlength: 3000 },
    descriptionEn: { type: String, trim: true, default: '', maxlength: 3000 },
    categoryId: { type: String, required: true, index: true, trim: true },
    brand: { type: String, trim: true, default: 'Bambino', index: true },
    originalPrice: { type: Number, required: true, min: 0 },
    discountedPrice: { type: Number, min: 0, default: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0, index: true },
    visible: { type: Boolean, default: true, index: true },
    archived: { type: Boolean, default: false, index: true },
    featured: { type: Boolean, default: false, index: true },
    bestSeller: { type: Boolean, default: false },
    newArrival: { type: Boolean, default: false, index: true },
    specialOffer: { type: Boolean, default: false },
    images: { type: [String], default: [] },
    variants: { type: [variantSchema], default: [] },
    attributes: { type: Map, of: String, default: {} },
    rating: { type: Number, min: 0, max: 5, default: 5 },
    reviewCount: { type: Number, min: 0, default: 0 },
    seo: {
      metaTitle: { type: String, default: '', maxlength: 160 },
      metaDescription: { type: String, default: '', maxlength: 320 },
    },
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

productSchema.index({ visible: 1, archived: 1, categoryId: 1 });
productSchema.index({ visible: 1, archived: 1, featured: 1 });
productSchema.index({ name: 'text', nameEn: 'text', description: 'text', descriptionEn: 'text', brand: 'text' });

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
