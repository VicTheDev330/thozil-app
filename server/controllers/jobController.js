import { pool, query } from '../db/postgres.js';
import { ConfirmationCard } from '../models/ConfirmationCard.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { WorkerReview } from '../models/WorkerReview.js';
import {
  evaluateFairWage,
  KERALA_DISTRICTS,
  SKILL_KEYS,
  VALID_PERKS,
  validateCoordinates,
} from '../utils/fairWage.js';

export async function listOpenJobs(req, res) {
  try {
    const { skill, district, hirerId, minWage, availableOnly } = req.query;
    const conditions = ["j.status = 'open'"];
    const params = [];

    if (typeof skill === 'string' && SKILL_KEYS.includes(skill)) {
      params.push(skill);
      conditions.push(`j.skill_key = $${params.length}`);
    }
    if (typeof district === 'string' && KERALA_DISTRICTS.includes(district)) {
      params.push(district);
      conditions.push(`j.district = $${params.length}`);
    }
    if (typeof hirerId === 'string' && /^\d+$/.test(hirerId)) {
      params.push(Number.parseInt(hirerId, 10));
      conditions.push(`j.hirer_id = $${params.length}`);
    }
    if (typeof minWage === 'string' && /^\d+$/.test(minWage)) {
      params.push(Number.parseInt(minWage, 10));
      conditions.push(`j.daily_wage >= $${params.length}`);
    }
    if (availableOnly === 'true' || availableOnly === '1') {
      conditions.push(
        `(SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id AND a.status IN ('accepted', 'completed')) < j.workers_needed`
      );
    }

    const sql = `
      SELECT
        j.id, j.hirer_id, j.skill_key, j.district, j.site_area, j.full_address, j.landmark,
        j.latitude::float AS latitude, j.longitude::float AS longitude,
        j.work_note, j.work_date,
        j.daily_wage, j.workers_needed, j.perks, j.fair_wage_badge, j.status, j.created_at,
        u.name AS hirer_name, u.hirer_type, u.preferred_lang AS hirer_lang,
        (SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id) AS applicant_count,
        (SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id AND a.status IN ('accepted', 'completed')) AS accepted_count
      FROM jobs j
      JOIN users u ON u.id = j.hirer_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY j.created_at DESC
    `;

    const result = await query(sql, params);
    return res.json({ jobs: result.rows });
  } catch (err) {
    console.error('List jobs error:', err);
    return res.status(500).json({ error: 'Failed to fetch jobs' });
  }
}

export async function getDistrictJobCounts(_req, res) {
  try {
    const result = await query(
      `SELECT district, COUNT(*)::int AS open_count
       FROM jobs
       WHERE status = 'open'
       GROUP BY district`
    );
    const counts = Object.fromEntries(KERALA_DISTRICTS.map((d) => [d, 0]));
    for (const row of result.rows) {
      if (row.district in counts) {
        counts[row.district] = row.open_count;
      }
    }
    return res.json({ counts });
  } catch (err) {
    console.error('District job counts error:', err);
    return res.status(500).json({ error: 'Failed to load district job counts' });
  }
}

export async function geocodeLocation(req, res) {
  try {
    const serverKey = process.env.GOOGLE_MAPS_SERVER_API_KEY || '';
    if (!serverKey) {
      return res.status(501).json({ error: 'Server-side geocoding key not configured' });
    }
    const { address, lat, lng } = req.query;
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    if (typeof address === 'string' && address.trim()) {
      url.searchParams.set('address', `${address.trim().slice(0, 200)}, Kerala, India`);
      url.searchParams.set('region', 'in');
    } else if (typeof lat === 'string' && typeof lng === 'string') {
      const coords = validateCoordinates(lat, lng);
      if (coords.latitude === null || coords.longitude === null) {
        return res.status(400).json({ error: 'Invalid coordinates' });
      }
      url.searchParams.set('latlng', `${coords.latitude},${coords.longitude}`);
    } else {
      return res.status(400).json({ error: 'Provide address or lat/lng query parameters' });
    }
    url.searchParams.set('key', serverKey);

    const apiRes = await fetch(url.toString());
    if (apiRes.status === 429) {
      return res.status(429).json({ error: 'Geocoding quota reached' });
    }
    const data = await apiRes.json();
    if (data.status !== 'OK' || !Array.isArray(data.results) || data.results.length === 0) {
      return res.json({ result: null, status: data.status });
    }
    const top = data.results[0];
    return res.json({
      result: {
        formattedAddress: top.formatted_address,
        latitude: top.geometry?.location?.lat ?? null,
        longitude: top.geometry?.location?.lng ?? null,
        placeId: top.place_id || '',
      },
    });
  } catch (err) {
    console.error('Geocode proxy error:', err);
    return res.status(500).json({ error: 'Geocoding lookup failed' });
  }
}

export async function createJob(req, res) {
  try {
    const {
      skill_key,
      district,
      site_area = '',
      full_address = '',
      landmark = '',
      latitude = null,
      longitude = null,
      work_note = '',
      work_date,
      daily_wage,
      workers_needed = 1,
      perks = [],
    } = req.body || {};

    if (!SKILL_KEYS.includes(skill_key)) {
      return res.status(400).json({ error: 'Invalid skill_key' });
    }
    if (!KERALA_DISTRICTS.includes(district)) {
      return res.status(400).json({ error: 'Invalid Kerala district' });
    }
    const wage = Number.parseInt(daily_wage, 10);
    if (!Number.isInteger(wage) || wage < 100 || wage > 50000) {
      return res.status(400).json({ error: 'Daily wage must be between ₹100 and ₹50,000' });
    }
    const count = Number.parseInt(workers_needed, 10);
    if (!Number.isInteger(count) || count < 1 || count > 50) {
      return res.status(400).json({ error: 'Workers needed must be between 1 and 50' });
    }

    let coords;
    try {
      coords = validateCoordinates(latitude, longitude);
    } catch (coordErr) {
      return res.status(400).json({ error: coordErr.message });
    }

    const cleanPerks = Array.isArray(perks)
      ? [...new Set(perks.filter((p) => typeof p === 'string' && VALID_PERKS.includes(p)))]
      : [];
    const cleanSiteArea = typeof site_area === 'string' ? site_area.trim().slice(0, 120) : '';
    const cleanFullAddress = typeof full_address === 'string' ? full_address.trim().slice(0, 400) : '';
    const cleanLandmark = typeof landmark === 'string' ? landmark.trim().slice(0, 160) : '';
    const cleanWorkNote = typeof work_note === 'string' ? work_note.trim().slice(0, 200) : '';
    const cleanWorkDate =
      typeof work_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(work_date)
        ? work_date
        : new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const fairWageBadge = evaluateFairWage(skill_key, wage);

    const inserted = await query(
      `INSERT INTO jobs (
         hirer_id, skill_key, district, site_area, full_address, landmark, latitude, longitude,
         work_note, work_date, daily_wage, workers_needed, perks, fair_wage_badge, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'open')
       RETURNING *`,
      [
        Number(req.user.id),
        skill_key,
        district,
        cleanSiteArea,
        cleanFullAddress,
        cleanLandmark,
        coords.latitude,
        coords.longitude,
        cleanWorkNote,
        cleanWorkDate,
        wage,
        count,
        cleanPerks,
        fairWageBadge,
      ]
    );

    return res.status(201).json({ job: inserted.rows[0] });
  } catch (err) {
    console.error('Create job error:', err);
    return res.status(500).json({ error: 'Failed to post job' });
  }
}

export async function applyToJob(req, res) {
  try {
    const jobId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(jobId)) {
      return res.status(400).json({ error: 'Invalid job id' });
    }

    const jobCheck = await query('SELECT id, status FROM jobs WHERE id = $1', [jobId]);
    if (jobCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }
    if (jobCheck.rows[0].status !== 'open') {
      return res.status(400).json({ error: 'Job is no longer open for applications' });
    }

    const existing = await query(
      'SELECT id FROM applications WHERE job_id = $1 AND worker_id = $2',
      [jobId, Number(req.user.id)]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Already applied to this job' });
    }

    const inserted = await query(
      `INSERT INTO applications (job_id, worker_id, status)
       VALUES ($1, $2, 'applied')
       RETURNING *`,
      [jobId, Number(req.user.id)]
    );

    return res.status(201).json({ application: inserted.rows[0] });
  } catch (err) {
    console.error('Apply error:', err);
    return res.status(500).json({ error: 'Failed to submit application' });
  }
}

export async function withdrawApplication(req, res) {
  try {
    const appId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(appId)) {
      return res.status(400).json({ error: 'Invalid application id' });
    }
    const deleted = await query(
      "DELETE FROM applications WHERE id = $1 AND worker_id = $2 AND status = 'applied' RETURNING id",
      [appId, Number(req.user.id)]
    );
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Pending application not found' });
    }
    return res.json({ withdrawn: true, id: appId });
  } catch (err) {
    console.error('Withdraw error:', err);
    return res.status(500).json({ error: 'Failed to withdraw application' });
  }
}

export async function getHirerJobsAndApplicants(req, res) {
  try {
    const hirerId = Number(req.user.id);
    const jobsRes = await query(
      'SELECT * FROM jobs WHERE hirer_id = $1 ORDER BY created_at DESC',
      [hirerId]
    );
    const jobs = jobsRes.rows;
    if (jobs.length === 0) {
      return res.json({ jobs: [] });
    }

    const jobIds = jobs.map((j) => Number(j.id));
    const appsRes = await query(
      `SELECT
        a.id, a.job_id, a.worker_id, a.status, a.created_at,
        u.name AS worker_name, u.phone AS worker_phone,
        u.preferred_lang AS worker_lang, u.district AS worker_district
       FROM applications a
       JOIN users u ON u.id = a.worker_id
       WHERE a.job_id = ANY($1::int[])
       ORDER BY a.created_at DESC`,
      [jobIds]
    );

    const workerIds = [...new Set(appsRes.rows.map((a) => Number(a.worker_id)))];
    const [profiles, cards, reviews] = await Promise.all([
      WorkerProfile.find({ userId: { $in: workerIds } }).lean(),
      ConfirmationCard.find({ jobId: { $in: jobIds } }).lean(),
      WorkerReview.find({ jobId: { $in: jobIds } }).lean(),
    ]);

    const profileMap = new Map(profiles.map((p) => [Number(p.userId), p]));
    const cardMap = new Map(cards.map((c) => [Number(c.applicationId), c]));
    const reviewAppSet = new Set(reviews.map((r) => Number(r.applicationId)));

    const enrichedJobs = jobs.map((job) => {
      const applicants = appsRes.rows
        .filter((a) => Number(a.job_id) === Number(job.id))
        .map((a) => ({
          ...a,
          workerProfile: profileMap.get(Number(a.worker_id)) || null,
          confirmationCard: cardMap.get(Number(a.id)) || null,
          reviewed: reviewAppSet.has(Number(a.id)),
        }));
      return {
        ...job,
        applicants,
      };
    });

    return res.json({ jobs: enrichedJobs });
  } catch (err) {
    console.error('Get hirer jobs error:', err);
    return res.status(500).json({ error: 'Failed to load posted jobs' });
  }
}

export async function getWorkerApplications(req, res) {
  try {
    const workerId = Number(req.user.id);
    const appsRes = await query(
      `SELECT
        a.id, a.job_id, a.worker_id, a.status, a.created_at,
        j.skill_key, j.district, j.site_area, j.full_address, j.landmark,
        j.latitude::float AS latitude, j.longitude::float AS longitude,
        j.work_note, j.work_date, j.daily_wage, j.workers_needed,
        j.perks, j.fair_wage_badge, j.status AS job_status,
        u.name AS hirer_name, u.hirer_type, u.phone AS hirer_phone, u.preferred_lang AS hirer_lang
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users u ON u.id = j.hirer_id
       WHERE a.worker_id = $1
       ORDER BY a.created_at DESC`,
      [workerId]
    );

    const cards = await ConfirmationCard.find({ workerId }).lean();
    const cardMap = new Map(cards.map((c) => [Number(c.applicationId), c]));

    const applications = appsRes.rows.map((a) => ({
      ...a,
      confirmationCard: cardMap.get(Number(a.id)) || null,
    }));

    return res.json({ applications });
  } catch (err) {
    console.error('Get worker applications error:', err);
    return res.status(500).json({ error: 'Failed to load applications' });
  }
}

export async function acceptApplication(req, res) {
  const client = await pool.connect();
  try {
    const applicationId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(applicationId)) {
      return res.status(400).json({ error: 'Invalid application id' });
    }

    await client.query('BEGIN');

    const appRes = await client.query(
      `SELECT
        a.id AS application_id, a.job_id, a.worker_id, a.status AS app_status,
        j.hirer_id, j.skill_key, j.district, j.work_date, j.daily_wage, j.workers_needed,
        j.perks, j.status AS job_status,
        h.preferred_lang AS hirer_lang,
        w.preferred_lang AS worker_lang
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users h ON h.id = j.hirer_id
       JOIN users w ON w.id = a.worker_id
       WHERE a.id = $1
       FOR UPDATE OF a, j`,
      [applicationId]
    );

    if (appRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Application not found' });
    }

    const row = appRes.rows[0];
    if (Number(row.hirer_id) !== Number(req.user.id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only the job hirer can accept applicants' });
    }
    if (row.job_status !== 'open' || row.app_status !== 'applied') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Application or job is no longer open' });
    }

    await client.query("UPDATE applications SET status = 'accepted' WHERE id = $1", [applicationId]);

    const acceptedCountRes = await client.query(
      "SELECT COUNT(*)::int AS cnt FROM applications WHERE job_id = $1 AND status IN ('accepted', 'completed')",
      [Number(row.job_id)]
    );
    const acceptedCount = acceptedCountRes.rows[0].cnt;

    if (acceptedCount >= Number(row.workers_needed)) {
      await client.query(
        "UPDATE applications SET status = 'rejected' WHERE job_id = $1 AND status = 'applied'",
        [Number(row.job_id)]
      );
      await client.query("UPDATE jobs SET status = 'accepted' WHERE id = $1", [Number(row.job_id)]);
    }

    const workDate =
      typeof req.body?.workDate === 'string' && req.body.workDate.trim()
        ? req.body.workDate.trim()
        : row.work_date
          ? new Date(row.work_date).toISOString().slice(0, 10)
          : new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const confirmationCard = await ConfirmationCard.create({
      jobId: Number(row.job_id),
      applicationId,
      hirerId: Number(row.hirer_id),
      workerId: Number(row.worker_id),
      hirerLang: row.hirer_lang,
      workerLang: row.worker_lang,
      skillKey: row.skill_key,
      district: row.district,
      agreedWage: Number(row.daily_wage),
      paymentMode: 'direct_cash_or_upi',
      workDate,
      perks: Array.isArray(row.perks) ? row.perks : [],
    });

    await client.query('COMMIT');
    return res.json({ status: 'accepted', confirmationCard });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Accept application error:', err);
    return res.status(500).json({ error: 'Failed to accept application' });
  } finally {
    client.release();
  }
}

export async function rejectApplication(req, res) {
  try {
    const applicationId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(applicationId)) {
      return res.status(400).json({ error: 'Invalid application id' });
    }
    const updated = await query(
      `UPDATE applications a
       SET status = 'rejected'
       FROM jobs j
       WHERE a.id = $1 AND a.job_id = j.id AND j.hirer_id = $2 AND a.status = 'applied'
       RETURNING a.id`,
      [applicationId, Number(req.user.id)]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Pending application not found' });
    }
    return res.json({ status: 'rejected', id: applicationId });
  } catch (err) {
    console.error('Reject application error:', err);
    return res.status(500).json({ error: 'Failed to reject application' });
  }
}

export async function completeApplication(req, res) {
  const client = await pool.connect();
  try {
    const applicationId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(applicationId)) {
      return res.status(400).json({ error: 'Invalid application id' });
    }
    if (req.body?.paymentSettledConfirmed !== true) {
      return res.status(400).json({
        error: 'Please confirm direct payment has been settled with the worker',
      });
    }

    await client.query('BEGIN');
    const appRes = await client.query(
      `SELECT a.id, a.job_id, a.status, j.hirer_id
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1
       FOR UPDATE OF a, j`,
      [applicationId]
    );

    if (appRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Application not found' });
    }
    const row = appRes.rows[0];
    if (Number(row.hirer_id) !== Number(req.user.id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (row.status !== 'accepted') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Only accepted jobs can be marked completed' });
    }

    await client.query("UPDATE applications SET status = 'completed' WHERE id = $1", [applicationId]);

    const openAcceptedRes = await client.query(
      "SELECT COUNT(*)::int AS cnt FROM applications WHERE job_id = $1 AND status = 'accepted'",
      [Number(row.job_id)]
    );
    if (openAcceptedRes.rows[0].cnt === 0) {
      await client.query("UPDATE jobs SET status = 'completed' WHERE id = $1", [Number(row.job_id)]);
    }

    await client.query('COMMIT');
    return res.json({ status: 'completed', paymentSettledConfirmed: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Complete application error:', err);
    return res.status(500).json({ error: 'Failed to mark job completed' });
  } finally {
    client.release();
  }
}
