import mongoose from 'mongoose';

/**
 * User Schema
 * Stores both Google OAuth users and local preview accounts.
 * Role is strictly 'customer' or 'admin' and defaults to 'customer'.
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    googleId: {
      type: String,
      sparse: true,
      index: true,
    },
    passwordHash: {
      type: String,
      select: false, // Never return password hashes in standard queries
    },
    profileImage: {
      type: String,
      default: '',
    },
    phone: {
      type: String,
      default: '',
      trim: true,
      maxlength: 30,
    },
    address: {
      street: { type: String, default: '', trim: true, maxlength: 200 },
      city: { type: String, default: '', trim: true, maxlength: 100 },
      postalCode: { type: String, default: '', trim: true, maxlength: 20 },
      country: { type: String, default: '', trim: true, maxlength: 80 },
    },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer',
      immutable: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
