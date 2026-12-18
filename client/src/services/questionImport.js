const letters = "ABCD";

function parseBlock(block) {
  const lines = block.split("\n").map(line => line.trim());
  const prompt = lines[0].replace(/^(?:Q(?:uestion)?\.?\s*)?\d+[.)]\s+/i, "");
  if (lines.length < 6 || lines.length > 7) {
    throw new Error("Use one line for the question, four for options and one for the answer. Separate questions with a blank line.");
  }
  const options = lines.slice(1, 5).map((line, i) => {
    const match = line.match(/^\(?([a-d])[.):]\s*(.*)$/i);
    if (match?.[1].toUpperCase() !== letters[i]) throw new Error("Label the options A, B, C and D in order.");
    return match[2].trim();
  });
  const answer = lines[5].match(/^(?:correct\s+)?(?:answer|ans)\s*[:.-]\s*([a-d])\.?$/i);
  if (!answer) throw new Error("End the question with an answer such as “Answer: B”.");
  const marks = lines[6]?.match(/^marks?\s*[:.-]\s*(\d+)$/i);
  if (lines[6] && !marks) throw new Error("Use a final line such as “Marks: 2”.");
  return [prompt, ...options, answer[1], marks?.[1] ?? "1"];
}

function makeQuestion(fields) {
  if (fields.length < 6 || fields.length > 7) {
    throw new Error("Use six or seven columns for the question, A–D, answer and optional marks.");
  }
  const [questionText, ...values] = fields.map(value => value.trim());
  const options = values.slice(0, 4);
  const answer = values[4].toUpperCase();
  const marks = Number(values[5] || 1);
  if (!questionText || options.some(option => !option)) throw new Error("Fill in the question and all four options.");
  if (new Set(options).size !== 4) throw new Error("Two answer options are identical.");
  if (!/^[A-D]$/.test(answer)) throw new Error("Use A, B, C or D for the correct answer.");
  if (!Number.isSafeInteger(marks) || marks < 1) throw new Error("Use a positive whole number for marks.");
  return { questionText, options, correctAnswer: letters.indexOf(answer), marks };
}

function signature(question) {
  return JSON.stringify([question.questionText, ...question.options].map(value => value.trim()));
}

export function parseQuestions(input, existing = []) {
  const text = input.replace(/\r\n?/g, "\n").replace(/^[ \n]+|[ \n]+$/g, "");
  const spreadsheet = text.split("\n", 1)[0].split("\t").length >= 6;
  const blocks = spreadsheet ? text.split("\n").filter(line => line.trim()) : text.split(/\n[ \t]*\n+/);
  if (spreadsheet && /^question(?: text)?\t(?:option )?a\t/i.test(blocks[0] || "")) blocks.shift();
  if (!text || !blocks.length) throw new Error("Paste at least one question.");
  if (blocks.length > 100) throw new Error("Paste up to 100 questions at a time.");
  const seen = new Set(existing.map(signature));
  const questions = blocks.map((block, index) => {
    try {
      const question = makeQuestion(spreadsheet ? block.split("\t") : parseBlock(block));
      const key = signature(question);
      if (seen.has(key)) throw new Error("This question and its choices already appear in the draft or batch.");
      seen.add(key);
      return question;
    } catch (error) {
      throw new Error("Question " + (index + 1) + " · " + error.message);
    }
  });
  if (new TextEncoder().encode(JSON.stringify({ questions })).length > 100 * 1024) {
    throw new Error("This batch exceeds 100 KB. Split it into smaller groups.");
  }
  return questions;
}
