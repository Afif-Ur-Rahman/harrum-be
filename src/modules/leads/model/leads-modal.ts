import mongoose, { Document, Model } from "mongoose";

export interface ILead extends Document {
  name: string;
  phone: string;
  message: string;
  isContacted: boolean;
}

type LeadModel = Model<ILead, object>;

const leadSchema = new mongoose.Schema<ILead, LeadModel>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone is required"],
      unique: true,
      trim: true,
    },
    message: {
      type: String,
      required: [true, "Message is required"],
      trim: true,
    },
    isContacted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

export const Lead = mongoose.model<ILead, LeadModel>("Lead", leadSchema);
