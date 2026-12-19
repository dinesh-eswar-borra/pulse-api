import { Schema, model } from "mongoose";

const monitoredEndpointSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    url: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    intervalMinutes: {
      type: Number,
      enum: [1, 5, 15],
      default: 5,
      required: true,
    },

    status: {
      type: String,
      enum: ["up", "down", "pending"],
      default: "pending",
    },

    lastCheckedAt: {
      type: Date,
      default: null,
    },

    lastResponseTime: {
      type: Number,
      default: null,
      min: 0,
    },

    lastStatusCode: {
      type: Number,
      default: null,
    },

    lastFailureReason: {
      type: String,
      default: null,
    },

    lastManualCheckAt: {
      type: Date,
      default: null,
    },

    nextRunAt: {
      type: Date,
      required: true,
    },

    urlGeneration: {
      type: Number,
      default: 1,
      min: 1,
    },

    checkLockUntil: {
      type: Date,
      default: null,
    },

    checkLockToken: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

monitoredEndpointSchema.index({ userId: 1 });

monitoredEndpointSchema.index({
  userId: 1,
  status: 1,
});

monitoredEndpointSchema.index({
  nextRunAt: 1,
  checkLockUntil: 1,
});

export const MonitoredEndpoint = model(
  "MonitoredEndpoint",
  monitoredEndpointSchema
);