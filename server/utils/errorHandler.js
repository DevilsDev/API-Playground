function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({ message: 'Invalid JSON payload' });
  }
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
}

module.exports = errorHandler;
