import { Schema, model } from "mongoose";

const HabitSchema = new Schema(
  {
    name: String,
    completedDates: [Date],
    userId: String,
  },
  {
    versionKey: false,
    timestamps: true,
  },
);

export const HabitModel = model("habit", HabitSchema);
