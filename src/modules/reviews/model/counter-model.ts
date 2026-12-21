import mongoose from "mongoose";

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new mongoose.Schema<ICounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false },
);

export const Counter =
  (mongoose.models.Counter as mongoose.Model<ICounter>) ||
  mongoose.model<ICounter>("Counter", counterSchema);

export const getNextAnonymousName = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: "anonymous-review" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );

  return `Anonymous ${counter.seq}`;
};
