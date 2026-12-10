// Private mode: when ACCESS_CODE is set, every /api request must carry it in the
// X-Access-Code header. Without ACCESS_CODE the API stays open (local development).
const crypto    = require('crypto');
const rateLimit = require('express-rate-limit');

const WRONG_CODES_PER_WINDOW = 10;

const digest = value => crypto.createHash('sha256').update(String(value)).digest();
const matches = (given, expected) => crypto.timingSafeEqual(digest(given), digest(expected));

const wrongCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: WRONG_CODES_PER_WINDOW,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many wrong access codes. Try again in 15 minutes.' },
});

function requireAccessCode(expected) {
  if (!expected) return (req, res, next) => next();
  // Only wrong codes count towards the limit, so people sharing an IP address (common on
  // mobile networks) aren't locked out by someone else's guesses.
  return (req, res, next) => {
    const given = req.get('X-Access-Code');
    if (given && matches(given, expected)) return next();
    wrongCodeLimiter(req, res, () => {
      res.status(401).json({ error: 'An access code is needed to use FloodSafe.', code: 'access_required' });
    });
  };
}

module.exports = { requireAccessCode };
