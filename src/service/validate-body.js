
module.exports = function validateAnalysis(req, res, next) {
  try {
    const { type, content } = req.body ?? {};

  // Validate type
  if (!type || !["email", "url"].includes(type)) {
    return res.status(400).json({
      success: false,
      error: "Invalid or missing analysis type.",
      field: "type"
    });
  }

  // Validate content
  if (
    typeof content !== "string" ||
    !content.trim()
  ) {
    return res.status(400).json({
      success: false,
      error: "Content is required and must be a string.",
      field: "content"
    });
  }

  // Content length
  if (content.length > 12000) {
    return res.status(413).json({
      success: false,
      error: "Content exceeds the maximum allowed length.",
      field: "content"
    });
  }

  // Pass only validated data
  req.validated = {
    type,
    content: content.trim()
  };

  next();
  } catch (error) {
    next(error);
  }
}
