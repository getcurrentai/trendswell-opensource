// Request validation with zod. Parsed, typed values end up on req.valid.

const validate = (schemas) => (req, res, next) => {
  const valid = {};
  const parts = ['params', 'query', 'body'];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (schemas[part]) {
      const result = schemas[part].safeParse(req[part]);
      if (!result.success) {
        const issue = result.error.issues[0];
        const field = issue.path.join('.');
        return res.status(400).json({
          message: field ? `${field}: ${issue.message}` : issue.message,
        });
      }
      valid[part] = result.data;
    }
  }
  req.valid = valid;
  return next();
};

module.exports = { validate };
