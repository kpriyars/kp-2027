/**
 * Vercel Serverless Function: /api/config
 * Returns public Supabase configuration from environment variables
 * so no credentials are hardcoded in frontend files.
 */
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ''
  });
};
