function requestLogger(req, res, next) {
  const startTime = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    console.log(
      `[${req.method}] ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)} ms`
    );
  });

  next();
}

module.exports = requestLogger;
