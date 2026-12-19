import { Schema, model } from "mongoose";

const monitoringCheckResultSchema = new Schema(
  {
    endpointId: {
      type: Schema.Types.ObjectId,
      ref: "MonitoredEndpoint",
      required: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    urlGeneration: {
      type: Number,
      required: true,
    },

    success: {
      type: Boolean,
      required: true,
    },

    statusCode: {
      type: Number,
      default: null,
    },

    responseTime: {
      type: Number,
      default: null,
      min: 0,
    },

    failureReason: {
      type: String,
      default: null,
    },

    trigger: {
      type: String,
      enum: ["initial", "scheduled", "manual"],
      required: true,
    },

    checkedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    versionKey: false,
  }
);

monitoringCheckResultSchema.index({
  endpointId: 1,
  checkedAt: -1,
});

monitoringCheckResultSchema.index({
  userId: 1,
  checkedAt: -1,
});

monitoringCheckResultSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export const MonitoringCheckResult = model(
  "MonitoringCheckResult",
  monitoringCheckResultSchema
);