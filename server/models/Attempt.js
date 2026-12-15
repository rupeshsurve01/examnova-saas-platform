const mongoose = require("mongoose");

const AttemptSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    answers: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Question",
          required: true,
        },

        selectedOption: {
          type: Number,
          required: true,
        },
      },
    ],

    answerRevision: { type: Number, default: 0 },
    answersSavedAt: Date,

    score: {
      type: Number,
      default: 0,
    },

    attemptNumber: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },

    startedAt: {
      type: Date,
      default: Date.now,
    },
    submittedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

AttemptSchema.index({ examId: 1, studentId: 1, attemptNumber: -1, createdAt: -1 });
AttemptSchema.index({ examId: 1, attemptNumber: -1, createdAt: -1 });
AttemptSchema.index({ studentId: 1, createdAt: -1 });
AttemptSchema.index({ submittedAt: 1, startedAt: 1 });
module.exports = mongoose.model("Attempt", AttemptSchema);
