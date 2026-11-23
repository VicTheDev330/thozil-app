import { pool, query } from '../db/postgres.js';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  HIGH_SEVERITY_CATEGORIES,
  KERALA_DISTRICTS,
  validateEvidenceUrl,
} from '../utils/fairWage.js';

function maskComplaintForRole(row, viewerRole, viewerId) {
  const isOwnerWorker = viewerRole === 'worker' && Number(row.worker_id) === Number(viewerId);
  const isAdmin = viewerRole === 'admin';
  const hideWorkerName = Boolean(row.anonymous_display) && !isOwnerWorker && !isAdmin;

  return {
    id: Number(row.id),
    complaint_code: row.complaint_code,
    worker_id: isAdmin || isOwnerWorker ? Number(row.worker_id) : null,
    hirer_id: Number(row.hirer_id),
    job_id: Number(row.job_id),
    application_id: Number(row.application_id),
    category: row.category,
    description: row.description,
    expected_resolution: row.expected_resolution,
    evidence_url: row.evidence_url || '',
    evidence_name: row.evidence_name || '',
    evidence_type: row.evidence_type || '',
    anonymous_display: Boolean(row.anonymous_display),
    status: row.status,
    resolution_notes: row.resolution_notes || '',
    admin_notes: isAdmin ? row.admin_notes || '' : '',
    created_at: row.created_at,
    updated_at: row.updated_at,
    skill_key: row.skill_key,
    district: row.district,
    site_area: row.site_area || '',
    daily_wage: Number(row.daily_wage),
    work_date: row.work_date,
    hirer_name: row.hirer_name,
    hirer_type: row.hirer_type,
    worker_name: hideWorkerName ? 'Anonymous Worker' : row.worker_name,
    worker_phone: isAdmin ? row.worker_phone : undefined,
    hirer_phone: isAdmin ? row.hirer_phone : undefined,
  };
}

async function hydrateComplaints(rows, viewerRole, viewerId) {
  if (rows.length === 0) return [];
  const complaintIds = rows.map((r) => Number(r.id));

  const [responsesRes, historyRes] = await Promise.all([
    query(
      `SELECT r.id, r.complaint_id, r.sender_id, r.sender_role, r.response_type, r.message, r.created_at,
              u.name AS sender_name
       FROM complaint_responses r
       JOIN users u ON u.id = r.sender_id
       WHERE r.complaint_id = ANY($1::int[])
       ORDER BY r.created_at ASC`,
      [complaintIds]
    ),
    query(
      `SELECT h.id, h.complaint_id, h.old_status, h.new_status, h.changed_by, h.remarks, h.created_at,
              u.name AS changed_by_name, u.role AS changed_by_role
       FROM complaint_status_history h
       JOIN users u ON u.id = h.changed_by
       WHERE h.complaint_id = ANY($1::int[])
       ORDER BY h.created_at ASC`,
      [complaintIds]
    ),
  ]);

  const complaintAnonMap = new Map(rows.map((r) => [Number(r.id), Boolean(r.anonymous_display)]));

  return rows.map((row) => {
    const cid = Number(row.id);
    const hideWorker =
      complaintAnonMap.get(cid) && viewerRole !== 'admin' && Number(row.worker_id) !== Number(viewerId);

    const responses = responsesRes.rows
      .filter((resp) => Number(resp.complaint_id) === cid)
      .filter((resp) => resp.response_type !== 'admin_note' || viewerRole === 'admin')
      .map((resp) => ({
        id: Number(resp.id),
        complaint_id: cid,
        sender_id: hideWorker && resp.sender_role === 'worker' ? null : Number(resp.sender_id),
        sender_role: resp.sender_role,
        sender_name:
          hideWorker && resp.sender_role === 'worker'
            ? 'Anonymous Worker'
            : resp.sender_role === 'admin'
              ? 'Platform Safety Admin'
              : resp.sender_name,
        response_type: resp.response_type,
        message: resp.message,
        created_at: resp.created_at,
      }));

    const history = historyRes.rows
      .filter((h) => Number(h.complaint_id) === cid)
      .map((h) => ({
        id: Number(h.id),
        complaint_id: cid,
        old_status: h.old_status,
        new_status: h.new_status,
        changed_by_role: h.changed_by_role,
        changed_by_name:
          hideWorker && h.changed_by_role === 'worker'
            ? 'Anonymous Worker'
            : h.changed_by_role === 'admin'
              ? 'Platform Safety Admin'
              : h.changed_by_name,
        remarks: h.remarks,
        created_at: h.created_at,
      }));

    return {
      ...maskComplaintForRole(row, viewerRole, viewerId),
      responses,
      history,
    };
  });
}

async function createNotification(client, { recipientId, complaintId, title, message, notificationType }) {
  await client.query(
    `INSERT INTO notifications (recipient_id, complaint_id, title, message, notification_type)
     VALUES ($1, $2, $3, $4, $5)`,
    [Number(recipientId), Number(complaintId), title, message, notificationType]
  );
}

export async function createComplaint(req, res) {
  const client = await pool.connect();
  try {
    const workerId = Number(req.user.id);
    const {
      application_id,
      job_id,
      category,
      description,
      expected_resolution,
      evidence_url = '',
      evidence_name = '',
      evidence_type = '',
      anonymous_display = false,
      idempotency_key = '',
    } = req.body || {};

    const appId = Number.parseInt(application_id, 10);
    const jobId = Number.parseInt(job_id, 10);
    if (!Number.isInteger(appId) || !Number.isInteger(jobId)) {
      return res.status(400).json({ error: 'Valid job application is required' });
    }
    if (!COMPLAINT_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid complaint category' });
    }
    if (typeof description !== 'string' || description.trim().length < 10) {
      return res.status(400).json({ error: 'Please provide at least 10 characters describing the issue' });
    }
    if (typeof expected_resolution !== 'string' || expected_resolution.trim().length < 3) {
      return res.status(400).json({ error: 'Please enter the expected resolution' });
    }

    let safeEvidenceUrl = '';
    try {
      safeEvidenceUrl = validateEvidenceUrl(evidence_url);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const cleanKey = typeof idempotency_key === 'string' ? idempotency_key.trim().slice(0, 64) : '';
    if (cleanKey) {
      const existingByKey = await client.query(
        'SELECT id FROM complaints WHERE worker_id = $1 AND idempotency_key = $2',
        [workerId, cleanKey]
      );
      if (existingByKey.rows.length > 0) {
        return res.status(409).json({ error: 'This complaint has already been submitted' });
      }
    }

    await client.query('BEGIN');

    // Verify application belongs to this worker & matches job
    const appRes = await client.query(
      `SELECT a.id AS application_id, a.job_id, a.worker_id, j.hirer_id, j.skill_key, j.district, j.daily_wage
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1 AND a.job_id = $2`,
      [appId, jobId]
    );
    if (appRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Job application not found' });
    }
    const appRow = appRes.rows[0];
    if (Number(appRow.worker_id) !== workerId) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only the worker associated with this application can report a problem' });
    }

    // Prevent rapid duplicate click submission for same application & category within 60 seconds
    const recentDup = await client.query(
      `SELECT id FROM complaints
       WHERE worker_id = $1 AND application_id = $2 AND category = $3
         AND created_at > NOW() - INTERVAL '60 seconds'`,
      [workerId, appId, category]
    );
    if (recentDup.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Duplicate complaint detected. Please wait before submitting again.' });
    }

    const insertRes = await client.query(
      `INSERT INTO complaints (
        worker_id, hirer_id, job_id, application_id, category, description,
        expected_resolution, evidence_url, evidence_name, evidence_type,
        anonymous_display, status, idempotency_key
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'submitted', $12)
      RETURNING *`,
      [
        workerId,
        Number(appRow.hirer_id),
        jobId,
        appId,
        category,
        description.trim().slice(0, 2000),
        expected_resolution.trim().slice(0, 500),
        safeEvidenceUrl,
        typeof evidence_name === 'string' ? evidence_name.trim().slice(0, 160) : '',
        typeof evidence_type === 'string' ? evidence_type.trim().slice(0, 64) : '',
        Boolean(anonymous_display),
        cleanKey,
      ]
    );

    const complaint = insertRes.rows[0];
    const complaintCode = `CMP-${1000 + Number(complaint.id)}`;
    await client.query('UPDATE complaints SET complaint_code = $1 WHERE id = $2', [
      complaintCode,
      complaint.id,
    ]);

    await client.query(
      `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
       VALUES ($1, NULL, 'submitted', $2, 'Complaint submitted by worker')`,
      [complaint.id, workerId]
    );

    // Direct delivery to Job Provider's notification inbox
    await createNotification(client, {
      recipientId: Number(appRow.hirer_id),
      complaintId: complaint.id,
      title: `New worker complaint (${complaintCode})`,
      message: `${category.replace(/_/g, ' ')} reported for ${appRow.skill_key} job in ${appRow.district}.`,
      notificationType: 'new_complaint',
    });

    await client.query(
      "UPDATE complaints SET status = 'delivered', updated_at = NOW() WHERE id = $1",
      [complaint.id]
    );

    await client.query(
      `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
       VALUES ($1, 'submitted', 'delivered', $2, 'Delivered directly to job provider account')`,
      [complaint.id, workerId]
    );

    await createNotification(client, {
      recipientId: workerId,
      complaintId: complaint.id,
      title: `Complaint submitted (${complaintCode})`,
      message: 'Your safety/wage complaint has been saved and delivered to the job provider.',
      notificationType: 'complaint_delivered',
    });

    await client.query('COMMIT');
    return res.status(201).json({
      complaint: { ...complaint, complaint_code: complaintCode, status: 'delivered' },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create complaint error:', err);
    return res.status(500).json({ error: 'Failed to submit complaint' });
  } finally {
    client.release();
  }
}

export async function listMyComplaints(req, res) {
  try {
    const workerId = Number(req.user.id);
    const result = await query(
      `SELECT c.*, j.skill_key, j.district, j.site_area, j.daily_wage, j.work_date,
              h.name AS hirer_name, h.hirer_type, h.phone AS hirer_phone,
              w.name AS worker_name, w.phone AS worker_phone
       FROM complaints c
       JOIN jobs j ON j.id = c.job_id
       JOIN users h ON h.id = c.hirer_id
       JOIN users w ON w.id = c.worker_id
       WHERE c.worker_id = $1
       ORDER BY c.created_at DESC`,
      [workerId]
    );
    const complaints = await hydrateComplaints(result.rows, 'worker', workerId);
    return res.json({ complaints });
  } catch (err) {
    console.error('List worker complaints error:', err);
    return res.status(500).json({ error: 'Failed to load complaints' });
  }
}

export async function listHirerComplaints(req, res) {
  try {
    const hirerId = Number(req.user.id);
    const result = await query(
      `SELECT c.*, j.skill_key, j.district, j.site_area, j.daily_wage, j.work_date,
              h.name AS hirer_name, h.hirer_type, h.phone AS hirer_phone,
              w.name AS worker_name, w.phone AS worker_phone
       FROM complaints c
       JOIN jobs j ON j.id = c.job_id
       JOIN users h ON h.id = c.hirer_id
       JOIN users w ON w.id = c.worker_id
       WHERE c.hirer_id = $1
       ORDER BY c.created_at DESC`,
      [hirerId]
    );
    const complaints = await hydrateComplaints(result.rows, 'hirer', hirerId);
    return res.json({ complaints });
  } catch (err) {
    console.error('List hirer complaints error:', err);
    return res.status(500).json({ error: 'Failed to load worker complaints' });
  }
}

export async function listAdminComplaints(req, res) {
  try {
    const { category, district, hirerId, status, unansweredOnly } = req.query;
    const conditions = [];
    const params = [];

    if (typeof category === 'string' && COMPLAINT_CATEGORIES.includes(category)) {
      params.push(category);
      conditions.push(`c.category = $${params.length}`);
    }
    if (typeof district === 'string' && KERALA_DISTRICTS.includes(district)) {
      params.push(district);
      conditions.push(`j.district = $${params.length}`);
    }
    if (typeof hirerId === 'string' && /^\d+$/.test(hirerId)) {
      params.push(Number.parseInt(hirerId, 10));
      conditions.push(`c.hirer_id = $${params.length}`);
    }
    if (typeof status === 'string' && COMPLAINT_STATUSES.includes(status)) {
      params.push(status);
      conditions.push(`c.status = $${params.length}`);
    }
    if (unansweredOnly === 'true') {
      conditions.push(`c.status IN ('submitted', 'delivered')`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT c.*, j.skill_key, j.district, j.site_area, j.daily_wage, j.work_date,
              h.name AS hirer_name, h.hirer_type, h.phone AS hirer_phone,
              w.name AS worker_name, w.phone AS worker_phone
       FROM complaints c
       JOIN jobs j ON j.id = c.job_id
       JOIN users h ON h.id = c.hirer_id
       JOIN users w ON w.id = c.worker_id
       ${whereClause}
       ORDER BY c.created_at DESC`,
      params
    );
    const complaints = await hydrateComplaints(result.rows, 'admin', Number(req.user.id));
    return res.json({ complaints });
  } catch (err) {
    console.error('Admin complaints error:', err);
    return res.status(500).json({ error: 'Failed to load admin complaints' });
  }
}

export async function acknowledgeComplaint(req, res) {
  const client = await pool.connect();
  try {
    const complaintId = Number.parseInt(req.params.id, 10);
    const hirerId = Number(req.user.id);
    if (!Number.isInteger(complaintId)) return res.status(400).json({ error: 'Invalid complaint id' });

    await client.query('BEGIN');
    const cRes = await client.query('SELECT * FROM complaints WHERE id = $1 FOR UPDATE', [complaintId]);
    if (cRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Complaint not found' });
    }
    const c = cRes.rows[0];
    if (Number(c.hirer_id) !== hirerId) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Unauthorized' });
    }
    if (c.status === 'resolved') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Complaint is already resolved' });
    }

    const oldStatus = c.status;
    if (oldStatus === 'submitted' || oldStatus === 'delivered') {
      await client.query(
        "UPDATE complaints SET status = 'acknowledged', updated_at = NOW() WHERE id = $1",
        [complaintId]
      );
      await client.query(
        `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
         VALUES ($1, $2, 'acknowledged', $3, 'Job provider acknowledged the complaint')`,
        [complaintId, oldStatus, hirerId]
      );
      await createNotification(client, {
        recipientId: c.worker_id,
        complaintId,
        title: `Complaint acknowledged (${c.complaint_code})`,
        message: 'The job provider has opened and acknowledged your complaint.',
        notificationType: 'complaint_acknowledged',
      });
    }

    await client.query('COMMIT');
    return res.json({ status: 'acknowledged' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Acknowledge error:', err);
    return res.status(500).json({ error: 'Failed to acknowledge complaint' });
  } finally {
    client.release();
  }
}

export async function respondToComplaint(req, res) {
  const client = await pool.connect();
  try {
    const complaintId = Number.parseInt(req.params.id, 10);
    const userId = Number(req.user.id);
    const userRole = req.user.role;
    const { message, requestAdditionalInfo = false, markUnderReview = false } = req.body || {};

    if (!Number.isInteger(complaintId)) return res.status(400).json({ error: 'Invalid complaint id' });
    if (typeof message !== 'string' || message.trim().length < 2) {
      return res.status(400).json({ error: 'Response message is required' });
    }

    await client.query('BEGIN');
    const cRes = await client.query('SELECT * FROM complaints WHERE id = $1 FOR UPDATE', [complaintId]);
    if (cRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Complaint not found' });
    }
    const c = cRes.rows[0];

    const isAuthorized =
      userRole === 'admin' ||
      (userRole === 'hirer' && Number(c.hirer_id) === userId) ||
      (userRole === 'worker' && Number(c.worker_id) === userId);

    if (!isAuthorized) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Not authorized to access this complaint' });
    }

    let responseType = 'message';
    let nextStatus = c.status;

    if (userRole === 'hirer') {
      responseType = requestAdditionalInfo ? 'info_request' : 'message';
      if (c.status !== 'resolved' && c.status !== 'escalated') {
        nextStatus = markUnderReview ? 'under_review' : 'response_submitted';
      }
    } else if (userRole === 'worker') {
      responseType = 'additional_info';
    } else if (userRole === 'admin') {
      responseType = 'admin_note';
      if (markUnderReview && c.status !== 'resolved') {
        nextStatus = 'under_review';
      }
    }

    await client.query(
      `INSERT INTO complaint_responses (complaint_id, sender_id, sender_role, response_type, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [complaintId, userId, userRole, responseType, message.trim().slice(0, 1500)]
    );

    if (nextStatus !== c.status) {
      await client.query(
        'UPDATE complaints SET status = $1, updated_at = NOW() WHERE id = $2',
        [nextStatus, complaintId]
      );
      await client.query(
        `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          complaintId,
          c.status,
          nextStatus,
          userId,
          requestAdditionalInfo
            ? 'Job provider requested additional information'
            : 'Response submitted',
        ]
      );
    } else {
      await client.query('UPDATE complaints SET updated_at = NOW() WHERE id = $1', [complaintId]);
    }

    if (userRole === 'hirer') {
      await createNotification(client, {
        recipientId: c.worker_id,
        complaintId,
        title: `Hirer responded (${c.complaint_code})`,
        message: requestAdditionalInfo
          ? 'The job provider requested additional information on your complaint.'
          : 'The job provider submitted a response to your complaint.',
        notificationType: 'hirer_responded',
      });
    } else if (userRole === 'worker') {
      await createNotification(client, {
        recipientId: c.hirer_id,
        complaintId,
        title: `Worker replied (${c.complaint_code})`,
        message: 'The worker submitted additional information regarding the complaint.',
        notificationType: 'worker_replied',
      });
    }

    await client.query('COMMIT');
    return res.status(201).json({ status: nextStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Respond complaint error:', err);
    return res.status(500).json({ error: 'Failed to submit response' });
  } finally {
    client.release();
  }
}

export async function escalateComplaint(req, res) {
  const client = await pool.connect();
  try {
    const complaintId = Number.parseInt(req.params.id, 10);
    const userId = Number(req.user.id);
    const userRole = req.user.role;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

    if (!Number.isInteger(complaintId)) return res.status(400).json({ error: 'Invalid complaint id' });

    await client.query('BEGIN');
    const cRes = await client.query('SELECT * FROM complaints WHERE id = $1 FOR UPDATE', [complaintId]);
    if (cRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Complaint not found' });
    }
    const c = cRes.rows[0];

    const allowed =
      userRole === 'admin' || (userRole === 'worker' && Number(c.worker_id) === userId);
    if (!allowed) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only the affected worker or administrator can escalate' });
    }
    if (c.status === 'resolved') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Resolved complaints cannot be escalated' });
    }

    const oldStatus = c.status;
    await client.query(
      "UPDATE complaints SET status = 'escalated', updated_at = NOW() WHERE id = $1",
      [complaintId]
    );
    const defaultRemark = HIGH_SEVERITY_CATEGORIES.includes(c.category)
      ? 'High-severity safety/wage complaint escalated for administrator review'
      : 'Escalated to platform administrator';
    await client.query(
      `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
       VALUES ($1, $2, 'escalated', $3, $4)`,
      [complaintId, oldStatus, userId, reason || defaultRemark]
    );

    await createNotification(client, {
      recipientId: c.hirer_id,
      complaintId,
      title: `Complaint escalated (${c.complaint_code})`,
      message: 'This complaint has been escalated to the Platform Safety Administrator.',
      notificationType: 'complaint_escalated',
    });
    await createNotification(client, {
      recipientId: c.worker_id,
      complaintId,
      title: `Status: Escalated (${c.complaint_code})`,
      message: 'Your complaint is escalated for administrator review.',
      notificationType: 'status_changed',
    });

    const adminsRes = await client.query("SELECT id FROM users WHERE role = 'admin'");
    for (const adm of adminsRes.rows) {
      await createNotification(client, {
        recipientId: adm.id,
        complaintId,
        title: `Escalated complaint (${c.complaint_code})`,
        message: `${c.category.replace(/_/g, ' ')} escalated and requires review.`,
        notificationType: 'complaint_escalated',
      });
    }

    await client.query('COMMIT');
    return res.json({ status: 'escalated' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Escalate error:', err);
    return res.status(500).json({ error: 'Failed to escalate complaint' });
  } finally {
    client.release();
  }
}

export async function resolveComplaint(req, res) {
  const client = await pool.connect();
  try {
    const complaintId = Number.parseInt(req.params.id, 10);
    const userId = Number(req.user.id);
    const userRole = req.user.role;
    const { resolutionNotes = '', adminNotes = '' } = req.body || {};

    if (!Number.isInteger(complaintId)) return res.status(400).json({ error: 'Invalid complaint id' });
    if (typeof resolutionNotes !== 'string' || resolutionNotes.trim().length < 5) {
      return res.status(400).json({ error: 'Please record resolution details before marking resolved' });
    }

    await client.query('BEGIN');
    const cRes = await client.query('SELECT * FROM complaints WHERE id = $1 FOR UPDATE', [complaintId]);
    if (cRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Complaint not found' });
    }
    const c = cRes.rows[0];

    const allowed =
      userRole === 'admin' || (userRole === 'hirer' && Number(c.hirer_id) === userId);
    if (!allowed) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only the responsible job provider or administrator can resolve this complaint' });
    }

    const oldStatus = c.status;
    await client.query(
      `UPDATE complaints
       SET status = 'resolved',
           resolution_notes = $1,
           admin_notes = CASE WHEN $2 <> '' THEN $2 ELSE admin_notes END,
           updated_at = NOW()
       WHERE id = $3`,
      [resolutionNotes.trim().slice(0, 1000), String(adminNotes || '').trim().slice(0, 1000), complaintId]
    );

    await client.query(
      `INSERT INTO complaint_responses (complaint_id, sender_id, sender_role, response_type, message)
       VALUES ($1, $2, $3, 'resolution', $4)`,
      [complaintId, userId, userRole, resolutionNotes.trim().slice(0, 1000)]
    );

    await client.query(
      `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
       VALUES ($1, $2, 'resolved', $3, $4)`,
      [complaintId, oldStatus, userId, resolutionNotes.trim().slice(0, 500)]
    );

    await createNotification(client, {
      recipientId: c.worker_id,
      complaintId,
      title: `Complaint resolved (${c.complaint_code})`,
      message: resolutionNotes.trim().slice(0, 160),
      notificationType: 'complaint_resolved',
    });

    if (userRole === 'admin') {
      await createNotification(client, {
        recipientId: c.hirer_id,
        complaintId,
        title: `Admin resolved complaint (${c.complaint_code})`,
        message: resolutionNotes.trim().slice(0, 160),
        notificationType: 'complaint_resolved',
      });
    }

    await client.query('COMMIT');
    return res.json({ status: 'resolved' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Resolve error:', err);
    return res.status(500).json({ error: 'Failed to resolve complaint' });
  } finally {
    client.release();
  }
}

export async function updateAdminNotes(req, res) {
  try {
    const complaintId = Number.parseInt(req.params.id, 10);
    const { adminNotes = '', markUnderReview = false } = req.body || {};
    if (!Number.isInteger(complaintId)) return res.status(400).json({ error: 'Invalid complaint id' });

    const cRes = await query('SELECT * FROM complaints WHERE id = $1', [complaintId]);
    if (cRes.rows.length === 0) return res.status(404).json({ error: 'Complaint not found' });
    const c = cRes.rows[0];

    const nextStatus = markUnderReview && c.status !== 'resolved' ? 'under_review' : c.status;
    await query(
      'UPDATE complaints SET admin_notes = $1, status = $2, updated_at = NOW() WHERE id = $3',
      [String(adminNotes || '').trim().slice(0, 1000), nextStatus, complaintId]
    );

    if (nextStatus !== c.status) {
      await query(
        `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks)
         VALUES ($1, $2, $3, $4, 'Administrator marked under review')`,
        [complaintId, c.status, nextStatus, Number(req.user.id)]
      );
      await query(
        `INSERT INTO notifications (recipient_id, complaint_id, title, message, notification_type)
         VALUES ($1, $2, $3, $4, 'status_changed')`,
        [
          c.worker_id,
          complaintId,
          `Status: Under Review (${c.complaint_code})`,
          'An administrator is investigating your complaint.',
        ]
      );
    }

    return res.json({ ok: true, status: nextStatus });
  } catch (err) {
    console.error('Admin notes error:', err);
    return res.status(500).json({ error: 'Failed to save investigation notes' });
  }
}

export async function listNotifications(req, res) {
  try {
    const userId = Number(req.user.id);
    const result = await query(
      `SELECT * FROM notifications WHERE recipient_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId]
    );
    const unreadCount = result.rows.filter((n) => !n.is_read).length;
    return res.json({ notifications: result.rows, unreadCount });
  } catch (err) {
    console.error('Notifications error:', err);
    return res.status(500).json({ error: 'Failed to load notifications' });
  }
}

export async function markNotificationRead(req, res) {
  try {
    const notifId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(notifId)) return res.status(400).json({ error: 'Invalid notification id' });
    await query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND recipient_id = $2',
      [notifId, Number(req.user.id)]
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error('Mark read error:', err);
    return res.status(500).json({ error: 'Failed to update notification' });
  }
}

export async function markAllNotificationsRead(req, res) {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1', [
      Number(req.user.id),
    ]);
    return res.json({ ok: true });
  } catch (err) {
    console.error('Mark all read error:', err);
    return res.status(500).json({ error: 'Failed to update notifications' });
  }
}
