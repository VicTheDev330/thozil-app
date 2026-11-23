import bcrypt from 'bcryptjs';
import { query } from '../db/postgres.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { signToken } from '../middleware/auth.js';
import { KERALA_DISTRICTS, SKILL_KEYS, VALID_LANGS } from '../utils/fairWage.js';

const VALID_HIRER_TYPES = ['homeowner', 'farmer', 'shop', 'contractor'];

export async function register(req, res) {
  try {
    const {
      name,
      phone,
      password,
      role,
      hirer_type = 'homeowner',
      preferred_lang = 'ml',
      district,
      skills = [],
      homeState = 'Kerala',
    } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Valid name is required' });
    }
    if (typeof phone !== 'string' || !/^[0-9]{10,15}$/.test(phone.trim())) {
      return res.status(400).json({ error: 'Valid 10-digit phone number is required' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (role !== 'hirer' && role !== 'worker') {
      return res.status(400).json({ error: 'Role must be hirer or worker' });
    }

    const cleanLang = VALID_LANGS.includes(preferred_lang) ? preferred_lang : 'ml';
    const cleanDistrict = KERALA_DISTRICTS.includes(district) ? district : KERALA_DISTRICTS[0];
    const cleanHirerType =
      role === 'hirer' && VALID_HIRER_TYPES.includes(hirer_type) ? hirer_type : 'homeowner';

    const existing = await query('SELECT id FROM users WHERE phone = $1', [phone.trim()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Phone number already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const inserted = await query(
      `INSERT INTO users (name, phone, password_hash, role, hirer_type, preferred_lang, district)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, phone, role, hirer_type, preferred_lang, district, created_at`,
      [name.trim(), phone.trim(), passwordHash, role, cleanHirerType, cleanLang, cleanDistrict]
    );

    const user = inserted.rows[0];
    let profile = null;

    if (role === 'worker') {
      const validSkills = Array.isArray(skills)
        ? skills.filter((s) => typeof s === 'string' && SKILL_KEYS.includes(s))
        : [];
      profile = await WorkerProfile.create({
        userId: Number(user.id),
        skills: validSkills.length > 0 ? validSkills : ['helper'],
        homeState: typeof homeState === 'string' && homeState.trim() ? homeState.trim() : 'Kerala',
        availableToday: true,
      });
    }

    const token = signToken(user);
    return res.status(201).json({ token, user, profile });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Registration failed' });
  }
}

export async function login(req, res) {
  try {
    const { phone, password, expectedRole } = req.body || {};
    if (typeof phone !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Phone and password are required' });
    }
    if (expectedRole && expectedRole !== 'worker' && expectedRole !== 'hirer' && expectedRole !== 'admin') {
      return res.status(400).json({ error: 'Invalid portal role' });
    }

    const result = await query(
      'SELECT id, name, phone, password_hash, role, hirer_type, preferred_lang, district FROM users WHERE phone = $1',
      [phone.trim()]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const row = result.rows[0];
    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (expectedRole && row.role !== expectedRole) {
      return res.status(403).json({
        error:
          row.role === 'hirer'
            ? 'This phone is registered as a Job Provider (Hirer). Please use Hirer Login.'
            : 'This phone is registered as a Worker. Please use Worker Login.',
      });
    }

    const user = {
      id: row.id,
      name: row.name,
      phone: row.phone,
      role: row.role,
      hirer_type: row.hirer_type,
      preferred_lang: row.preferred_lang,
      district: row.district,
    };

    const profile =
      user.role === 'worker' ? await WorkerProfile.findOne({ userId: Number(user.id) }).lean() : null;

    const token = signToken(user);
    return res.json({ token, user, profile });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
}

export async function updateLanguage(req, res) {
  try {
    const { preferred_lang } = req.body || {};
    if (!VALID_LANGS.includes(preferred_lang)) {
      return res.status(400).json({ error: 'Unsupported language code' });
    }
    const updated = await query(
      'UPDATE users SET preferred_lang = $1 WHERE id = $2 RETURNING id, name, phone, role, hirer_type, preferred_lang, district',
      [preferred_lang, Number(req.user.id)]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: updated.rows[0] });
  } catch (err) {
    console.error('Update language error:', err);
    return res.status(500).json({ error: 'Failed to update language' });
  }
}

export async function toggleAvailability(req, res) {
  try {
    if (req.user.role !== 'worker') {
      return res.status(403).json({ error: 'Workers only' });
    }
    const availableToday = Boolean(req.body?.availableToday);
    const profile = await WorkerProfile.findOneAndUpdate(
      { userId: Number(req.user.id) },
      { $set: { availableToday } },
      { new: true }
    ).lean();
    return res.json({ profile });
  } catch (err) {
    console.error('Availability error:', err);
    return res.status(500).json({ error: 'Failed to update availability' });
  }
}

export async function updateWorkerProfile(req, res) {
  try {
    if (req.user.role !== 'worker') {
      return res.status(403).json({ error: 'Workers only' });
    }
    const { skills, district } = req.body || {};
    const validSkills = Array.isArray(skills)
      ? skills.filter((s) => typeof s === 'string' && SKILL_KEYS.includes(s))
      : null;

    if (district && KERALA_DISTRICTS.includes(district)) {
      await query('UPDATE users SET district = $1 WHERE id = $2', [district, Number(req.user.id)]);
    }

    const updateFields = {};
    if (validSkills && validSkills.length > 0) {
      updateFields.skills = [...new Set(validSkills)];
    }

    const profile = await WorkerProfile.findOneAndUpdate(
      { userId: Number(req.user.id) },
      { $set: updateFields },
      { new: true }
    ).lean();

    return res.json({ profile });
  } catch (err) {
    console.error('Update worker profile error:', err);
    return res.status(500).json({ error: 'Failed to update worker profile' });
  }
}
