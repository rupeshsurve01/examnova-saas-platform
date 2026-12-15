const mongoose = require("mongoose")

const QuestionSchema = new mongoose.Schema(
{
    examId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Exam",
        required: true
    },

    questionText: {
        type: String,
        required: true,
        trim: true
    },

    options: {
        type: [String],
        required: true,
         validate: [arr => arr.length >= 2, "At least two options required"]
    },

    correctAnswer: {
        type: Number,
        required: true,
          min: 0
    },

    marks: {
        type: Number,
        required: true
    }
},
{
    timestamps: true
}
)

QuestionSchema.index({ examId: 1, createdAt: 1 });
module.exports = mongoose.model("Question", QuestionSchema)