const axios = require("axios");
const EmailHistory = require("../models/EmailHistory");
const extractPdfText = require("../utils/pdfParser");

exports.generateEmail = async (req, res) => {
  try {
    const { prompt } = req.body;

    // 1. Validate prompt
    if (!prompt) {
      return res.status(400).json({
        message: "Please enter a prompt or job details.",
      });
    }

    if (typeof prompt !== "string") {
      return res.status(400).json({
        message: "Prompt must be a string",
      });
    }

    if (!prompt.trim()) {
      return res.status(400).json({
        message: "Prompt cannot be empty",
      });
    }

    if (prompt.length > 2000) {
      return res.status(400).json({
        message: "Prompt cannot exceed 2000 characters",
      });
    }

    // 2. Check whether resume is attached
    let resumeText = "";
    let generationMode = "prompt";

    if (req.file) {
      // Verify actual PDF signature
      const pdfSignature = req.file.buffer.subarray(0, 5).toString();

      if (pdfSignature !== "%PDF-") {
        return res.status(400).json({
          message: "Invalid PDF file.",
        });
      }

      // Extract text from resume
      resumeText = await extractPdfText(req.file.buffer);

      if (resumeText.length > 30000) {
        return res.status(400).json({
          message: "Resume text is too long. Please upload a shorter resume.",
        });
      }

      generationMode = "resume";
    }

    // 3. Check Groq API key
    const groqApiKey = process.env.GROQ_API_KEY;

    if (!groqApiKey) {
      return res.status(500).json({
        message: "AI service is not configured",
      });
    }

    // 4. Create system prompt
    const systemPrompt = `
You are an expert job outreach strategist
and professional cold email writer.

Your task is to generate professional
and personalized job application emails.

IMPORTANT RULES:

- Make realistic professional assumptions.
- Do not ask for clarification.
- Avoid generic phrases.
- Keep content concise and structured.
- Never invent candidate achievements.
- Never invent work experience.
- Never invent skills or projects.
- Use only information provided by the user.
- Do not claim professional experience
  if the candidate is a fresher.

EMAIL RULES:

- Subject: 6-9 words.
- Email body: 60-90 words.
- LinkedIn DM: 30-50 words.
- Follow-up email: 50-80 words.
- Professional and confident tone.
- Include a clear call to action.
- Do not use markdown or explanations.

Return ONLY valid JSON:

{
  "subject": "",
  "emailBody": "",
  "linkedInDM": "",
  "followUpEmail": ""
}

All four fields must be strings.
`;

    // 5. Create AI prompt based on selected mode
    let fullPrompt;

    if (req.file) {
      // Resume-based generation
      fullPrompt = `
${systemPrompt}

GENERATION MODE: RESUME BASED

USER'S JOB REQUEST:
${prompt.trim()}

UPLOADED RESUME CONTENT:
${resumeText}

INSTRUCTIONS:

1. Read the uploaded resume carefully.
2. Identify relevant technical skills.
3. Identify relevant projects.
4. Use the candidate's actual education.
5. Match resume information with the job request.
6. Highlight the most relevant qualifications.
7. Write a personalized cold email.
8. Do not mention qualifications that are
   not supported by the resume.

Generate the email using BOTH the job request
and uploaded resume.

Return ONLY valid JSON.
`;
    } else {
      // Existing prompt-based generation
      fullPrompt = `
${systemPrompt}

GENERATION MODE: PROMPT BASED

USER REQUEST:
${prompt.trim()}

Generate a professional cold email
based on the user's request.

Return ONLY valid JSON.
`;
    }

    // 6. Call Groq API
    const aiResponse = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-120b",

        messages: [
          {
            role: "user",
            content: fullPrompt,
          },
        ],

        temperature: 0.7,
        max_completion_tokens: 4096,
        reasoning_effort: "low",

        response_format: {
          type: "json_object",
        },
      },
      {
        headers: {
          Authorization: `Bearer ${groqApiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 60000,
      },
    );

    // 7. Validate Groq response
    const choice = aiResponse.data.choices?.[0];

    if (!choice) {
      throw new Error("Groq returned no completion choices");
    }

    const generatedText = choice.message?.content;

    if (!generatedText || !generatedText.trim()) {
      throw new Error("Groq returned empty content");
    }

    // 8. Parse JSON response
    let parsedResponse;

    try {
      parsedResponse = JSON.parse(generatedText);
    } catch (parseError) {
      console.error("JSON parse error:", parseError.message);

      return res.status(500).json({
        message: "Failed to parse AI response",
        error: "The AI returned invalid JSON. Please try again.",
      });
    }

    // 9. Prepare generated email
    const emailData = {
      subject: parsedResponse.subject || "",
      emailBody: parsedResponse.emailBody || "",
      linkedInDM: parsedResponse.linkedInDM || "",
      followUpEmail: parsedResponse.followUpEmail || "",
    };

    // 10. Validate generated content
    const requiredFields = [
      "subject",
      "emailBody",
      "linkedInDM",
      "followUpEmail",
    ];

    const isValid = requiredFields.every(
      (field) =>
        typeof emailData[field] === "string" &&
        emailData[field].trim().length > 0,
    );

    if (!isValid) {
      return res.status(500).json({
        message: "AI generated incomplete email data. Please try again.",
      });
    }

    // 11. Save generated email to MongoDB
    const historyEntry = await EmailHistory.create({
      userId: req.user._id,

      prompt: req.file
        ? `[Resume-based generation: ${req.file.originalname}]\n${prompt.trim()}`
        : prompt.trim(),

      subject: emailData.subject,
      emailBody: emailData.emailBody,
      linkedInDM: emailData.linkedInDM,
      followUpEmail: emailData.followUpEmail,
    });

    // 12. Send response to frontend
    return res.status(200).json({
      ...historyEntry.toObject(),
      generationMode,
      message: "Email generated successfully!",
    });
  } catch (error) {
    console.error(
      "AI Generation Error:",
      error.response?.data || error.message,
    );

    if (error.response?.status === 429) {
      return res.status(429).json({
        message: "Too many requests. Please wait before trying again.",
        error: "Rate limit exceeded",
      });
    }

    if (error.response) {
      return res.status(502).json({
        message: "AI service failed to generate email.",
      });
    }

    return res.status(500).json({
      message: "Failed to generate email",
      error: error.message,
    });
  }
};

// Get email generation history
exports.getHistory = async (req, res) => {
  try {
    const history = await EmailHistory.find({
      userId: req.user._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json(history);
  } catch (error) {
    console.error("History Error:", error.message);

    return res.status(500).json({
      message: "Failed to fetch history",
    });
  }
};
