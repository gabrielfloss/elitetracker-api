import { Request, Response } from "express";
import { HabitModel } from "../models/habit.model";
import { date, z } from "zod";
import { buildValidationErrorMessage } from "../utils/buildValidationErrorMessage";
import mongoose from "mongoose";
import dayjs from "dayjs";

export class HabitsController {
  store = async (req: Request, res: Response): Promise<Response> => {
    const schema = z.object({
      name: z.string(),
    });

    const habit = schema.safeParse(req.body);

    if (!habit.success) {
      const errors = buildValidationErrorMessage(habit.error.issues);

      return res.status(422).json({ message: errors });
    }

    console.log(habit);

    const findHabit = await HabitModel.findOne({
      name: habit.data.name,
    });

    if (findHabit) {
      return res.status(400).json({ message: "Habit already exists" });
    }

    const newHabit = await HabitModel.create({
      name: habit.data.name,
      completedDates: [],
      userId: req.user.id,
    });

    return res.status(201).json(newHabit);
  };

  index = async (req: Request, res: Response) => {
    const habits = await HabitModel.find({
      userId: req.user.id,
    }).sort({ name: 1 });

    return res.status(200).json(habits);
  };

  remove = async (req: Request, res: Response) => {
    const schema = z.object({
      id: z.string(),
    });

    const habit = schema.safeParse(req.params);

    if (!habit.success) {
      const errors = buildValidationErrorMessage(habit.error.issues);

      return res.status(422).json({ message: errors });
    }

    const findHabit = await HabitModel.findOne({
      _id: habit.data.id,
      userId: req.user.id,
    });

    if (!findHabit) {
      return res.status(404).json({ message: "Habit not found." });
    }

    await HabitModel.deleteOne({
      _id: habit.data.id,
    });

    return res.status(204).send();
  };

  toggle = async (req: Request, res: Response) => {
    const schema = z.object({
      id: z.string(),
    });

    const validated = schema.safeParse(req.params);

    if (!validated.success) {
      const errors = buildValidationErrorMessage(validated.error.issues);

      return res.status(422).json({ message: errors });
    }

    const findHabit = await HabitModel.findOne({
      _id: validated.data.id,
      userId: req.user.id,
    });

    if (!findHabit) {
      return res.status(404).json({ message: "Habit not found." });
    }

    const now = dayjs().startOf("day").toISOString();

    console.log(findHabit);

    const isHabitCompleted = findHabit
      .toObject()
      ?.completedDates.find(
        (item) => dayjs(String(item)).toISOString() === now,
      );

    console.log(isHabitCompleted);

    if (isHabitCompleted) {
      const habitUpdated = await HabitModel.findOneAndUpdate(
        {
          _id: validated.data.id,
        },
        {
          $pull: {
            completedDates: now,
          },
        },
        {
          returnDocument: "after",
        },
      );

      return res.status(200).json(habitUpdated);
    }

    const habitUpdated = await HabitModel.findOneAndUpdate(
      {
        _id: validated.data.id,
      },
      {
        $push: {
          completedDates: now,
        },
      },
      {
        returnDocument: "after",
      },
    );

    return res.status(200).json(habitUpdated);
  };

  metrics = async (req: Request, res: Response) => {
    const schema = z.object({
      id: z.string(),
      date: z.coerce.date(),
    });
    const validated = schema.safeParse({ ...req.params, ...req.query });

    if (!validated.success) {
      const errors = buildValidationErrorMessage(validated.error.issues);

      return res.status(422).json({ message: errors });
    }

    const dateFrom = dayjs(validated.data.date).startOf("month");
    const dateTo = dayjs(validated.data.date).endOf("month");

    const [habitsMetrics] = await HabitModel.aggregate()
      .match({
        _id: new mongoose.Types.ObjectId(validated.data.id),
        userId: req.user.id,
      })
      .project({
        _id: 1,
        name: 1,
        completedDates: {
          $filter: {
            input: "$completedDates",
            as: "completedDate",
            cond: {
              $and: [
                {
                  $gte: ["$$completedDate", dateFrom.toDate()],
                },
                {
                  $lte: ["$$completedDate", dateTo.toDate()],
                },
              ],
            },
          },
        },
      });

    if (!habitsMetrics) {
      return res.status(404).json({ message: "Habit not found." });
    }

    return res.status(200).json(habitsMetrics);
  };
}
