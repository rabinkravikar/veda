export default function privateNoStore(req, res, next) {
  res.set('Cache-Control', 'private, no-store, max-age=0');
  next();
}
