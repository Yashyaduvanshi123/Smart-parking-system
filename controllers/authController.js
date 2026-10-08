const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const generateToken = (admin) => {
  return jwt.sign(
    {
      id: admin.id,
      name: admin.name || admin.username,
      email: admin.email || `${admin.username}@smartparking.com`
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// @desc    Create New Admin Account
// @route   POST /api/auth/register
const registerAdmin = async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    // 1. Validation: Required fields
    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'All fields (Name, Email, Password, Confirm Password) are required.'
      });
    }

    // 2. Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    // 3. Password length check
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    // 4. Confirm password match check
    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match. Please re-enter.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    // 5. Duplicate email check
    const [existing] = await pool.query(
      'SELECT id FROM admins WHERE email = ?',
      [cleanEmail]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `An admin account with email "${cleanEmail}" already exists.`
      });
    }

    // 6. Hash password securely using bcrypt
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // 7. Insert into MySQL database
    const usernameFallback = cleanEmail.split('@')[0] + '_' + Date.now().toString().slice(-4);
    const [result] = await pool.query(
      'INSERT INTO admins (name, email, username, password, auth_provider) VALUES (?, ?, ?, ?, "local")',
      [cleanName, cleanEmail, usernameFallback, passwordHash]
    );

    const newAdmin = {
      id: result.insertId,
      name: cleanName,
      email: cleanEmail
    };

    const token = generateToken(newAdmin);

    res.status(201).json({
      success: true,
      message: 'Admin account created successfully!',
      admin: newAdmin,
      token
    });
  } catch (error) {
    console.error('Register Admin Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during admin registration.',
      error: error.message
    });
  }
};

// @desc    Admin Login (Email/Username + Password)
// @route   POST /api/auth/login
const loginAdmin = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const loginIdentifier = (email || username || '').trim();

    if (!loginIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email/username and password.'
      });
    }

    // Query admin user by email or username
    const [rows] = await pool.query(
      'SELECT * FROM admins WHERE email = ? OR username = ?',
      [loginIdentifier.toLowerCase(), loginIdentifier]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User account not found.'
      });
    }

    const admin = rows[0];

    if (!admin.password) {
      return res.status(401).json({
        success: false,
        message: 'This account was created using Google Sign-In. Please click "Continue with Google".'
      });
    }

    // Verify password with bcrypt (supporting plain text fallback for legacy accounts)
    let isMatch = false;
    if (admin.password.startsWith('$2a$') || admin.password.startsWith('$2b$')) {
      isMatch = await bcrypt.compare(password, admin.password);
    } else {
      isMatch = admin.password === password;
    }

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const adminInfo = {
      id: admin.id,
      name: admin.name || admin.username || 'Admin User',
      email: admin.email || `${admin.username}@smartparking.com`
    };

    const token = generateToken(adminInfo);

    res.status(200).json({
      success: true,
      message: 'Login successful!',
      admin: adminInfo,
      token
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication.',
      error: error.message
    });
  }
};

// @desc    Get Current Admin Profile
// @route   GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, username, auth_provider, created_at FROM admins WHERE id = ?',
      [req.admin.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Admin user not found.'
      });
    }

    res.status(200).json({
      success: true,
      admin: rows[0]
    });
  } catch (error) {
    console.error('Get Me Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving admin profile.'
    });
  }
};

// @desc    Initiate Google OAuth Flow
// @route   GET /api/auth/google
const initiateGoogleAuth = (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const redirectUri = (process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback').trim();

  if (!clientId || clientId === 'your_google_client_id') {
    return res.status(503).json({
      success: false,
      message: 'Google OAuth credentials are not configured in your .env file yet. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
    });
  }

  const rootUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
  const options = {
    redirect_uri: redirectUri,
    client_id: clientId,
    access_type: 'offline',
    response_type: 'code',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/userinfo.email'
    ].join(' ')
  };

  const queryString = new URLSearchParams(options).toString();
  return res.redirect(`${rootUrl}?${queryString}`);
};

// @desc    Handle Google OAuth Callback
// @route   GET /api/auth/google/callback
const handleGoogleCallback = async (req, res) => {
  const { code } = req.query;
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = (process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback').trim();

  if (!code) {
    return res.redirect('/?error=google_auth_failed');
  }

  try {
    // 1. Exchange authorization code for access & ID token
    const tokenUrl = 'https://oauth2.googleapis.com/token';
    const tokenResponse = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });

    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok) {
      throw new Error(tokens.error_description || 'Failed to exchange authorization code');
    }

    // 2. Fetch Google user profile
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` }
    });

    const googleUser = await userRes.json();
    if (!googleUser.email) {
      throw new Error('Could not retrieve email from Google account.');
    }

    const { email, name, id: google_id } = googleUser;
    const cleanEmail = email.toLowerCase();
    const cleanName = name || 'Google Admin';

    // 3. Find or Create Admin in MySQL database
    const [existing] = await pool.query(
      'SELECT * FROM admins WHERE email = ? OR google_id = ?',
      [cleanEmail, google_id]
    );

    let admin;

    if (existing.length > 0) {
      admin = existing[0];
      // Update google_id if missing
      if (!admin.google_id) {
        await pool.query('UPDATE admins SET google_id = ? WHERE id = ?', [google_id, admin.id]);
      }
    } else {
      // Create new Google admin account (password is NULL for Google OAuth accounts)
      const usernameFallback = cleanEmail.split('@')[0] + '_g' + Date.now().toString().slice(-4);
      const [result] = await pool.query(
        'INSERT INTO admins (name, email, username, password, auth_provider, google_id) VALUES (?, ?, ?, NULL, "google", ?)',
        [cleanName, cleanEmail, usernameFallback, google_id]
      );
      admin = {
        id: result.insertId,
        name: cleanName,
        email: cleanEmail
      };
    }

    const adminInfo = {
      id: admin.id,
      name: admin.name || cleanName,
      email: admin.email || cleanEmail
    };

    const token = generateToken(adminInfo);

    // Redirect back to frontend dashboard with token parameter
    const adminParam = encodeURIComponent(JSON.stringify(adminInfo));
    res.redirect(`/?auth_token=${token}&admin=${adminParam}`);
  } catch (error) {
    console.error('Google Callback Error:', error);
    res.redirect(`/?error=${encodeURIComponent(error.message)}`);
  }
};

module.exports = {
  registerAdmin,
  loginAdmin,
  getMe,
  initiateGoogleAuth,
  handleGoogleCallback
};
