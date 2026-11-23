import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool } from './postgres.js';
import { connectMongo } from './mongo.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ConfirmationCard } from '../models/ConfirmationCard.js';
import { WorkerReview } from '../models/WorkerReview.js';
import { evaluateFairWage } from '../utils/fairWage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function seed() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schemaSql);
  await connectMongo();

  await pool.query(
    'TRUNCATE notifications, complaint_status_history, complaint_responses, complaints, applications, jobs, users RESTART IDENTITY CASCADE'
  );
  await Promise.all([
    WorkerProfile.deleteMany({}),
    ConfirmationCard.deleteMany({}),
    WorkerReview.deleteMany({}),
  ]);

  const demoPasswordHash = await bcrypt.hash('thozhil123', 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const usersInput = [
    { name: 'Rajan Nair', phone: '9847000001', role: 'hirer', hirer_type: 'homeowner', preferred_lang: 'ml', district: 'Palakkad' },
    { name: 'Suresh Kumar', phone: '9847000002', role: 'worker', hirer_type: null, preferred_lang: 'ml', district: 'Palakkad' },
    { name: 'Rafiq Islam', phone: '9847000003', role: 'worker', hirer_type: null, preferred_lang: 'bn', district: 'Ernakulam' },
    { name: 'Meera Menon', phone: '9847000004', role: 'hirer', hirer_type: 'contractor', preferred_lang: 'en', district: 'Ernakulam' },
    { name: 'Bikash Das', phone: '9847000005', role: 'worker', hirer_type: null, preferred_lang: 'or', district: 'Thrissur' },
    { name: 'Dipak Borah', phone: '9847000006', role: 'worker', hirer_type: null, preferred_lang: 'as', district: 'Kozhikode' },
    { name: 'Safety Admin', phone: '9847000099', role: 'admin', hirer_type: null, preferred_lang: 'en', district: 'Palakkad' },
  ];

  const userIds = {};
  for (const u of usersInput) {
    const res = await pool.query(
      `INSERT INTO users (name, phone, password_hash, role, hirer_type, preferred_lang, district)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [u.name, u.phone, demoPasswordHash, u.role, u.hirer_type || 'homeowner', u.preferred_lang, u.district]
    );
    userIds[u.phone] = res.rows[0].id;
  }

  const jobsInput = [
    { hirer: '9847000001', skill_key: 'painter', district: 'Palakkad', site_area: 'Ottapalam Main Rd', full_address: 'Near Bus Stand, Ottapalam Main Road, Palakkad 679101', landmark: 'Opposite Ottapalam Railway Gate', latitude: 10.7728, longitude: 76.3773, daily_wage: 950, workers_needed: 2, perks: ['food'], status: 'open' },
    { hirer: '9847000004', skill_key: 'mason', district: 'Ernakulam', site_area: 'Kakkanad Infopark Rd', full_address: 'Infopark Phase 2 Road, Kakkanad, Kochi 682030', landmark: 'Near Kusumagiri Hospital Junction', latitude: 10.0159, longitude: 76.3419, daily_wage: 1050, workers_needed: 3, perks: ['food', 'stay'], status: 'open' },
    { hirer: '9847000001', skill_key: 'coconut_climber', district: 'Palakkad', site_area: 'Chittur Farm', full_address: 'Tattamangalam Estate Road, Chittur, Palakkad 678101', landmark: 'Near Chittur Kavu Temple', latitude: 10.6997, longitude: 76.7438, daily_wage: 1100, workers_needed: 1, perks: ['food', 'transport'], status: 'open' },
    { hirer: '9847000004', skill_key: 'plumber', district: 'Thrissur', site_area: 'Swaraj Round East', full_address: 'East Fort Road, Swaraj Round, Thrissur 680005', landmark: 'Beside Vadakkumnathan East Gate', latitude: 10.5256, longitude: 76.2165, daily_wage: 900, workers_needed: 1, perks: ['transport'], status: 'open' },
    { hirer: '9847000001', skill_key: 'farmhand', district: 'Malappuram', site_area: 'Manjeri Paddy Belt', full_address: 'Kovoor Bypass Road, Manjeri, Malappuram 676121', landmark: 'Near Manjeri Govt Medical College', latitude: 11.1194, longitude: 76.1204, daily_wage: 750, workers_needed: 4, perks: ['food'], status: 'open' },
    { hirer: '9847000004', skill_key: 'electrician', district: 'Kozhikode', site_area: 'Mavoor Rd', full_address: 'Mavoor Road Junction, Kozhikode 673004', landmark: 'Near Focus Mall', latitude: 11.2577, longitude: 75.7849, daily_wage: 980, workers_needed: 1, perks: ['transport'], status: 'open' },
    { hirer: '9847000001', skill_key: 'helper', district: 'Thiruvananthapuram', site_area: 'Kazhakkoottam', full_address: 'NH Bypass Service Road, Kazhakkoottam, Thiruvananthapuram 695582', landmark: 'Opposite Technopark Phase 1', latitude: 8.5678, longitude: 76.8732, daily_wage: 720, workers_needed: 2, perks: ['stay'], status: 'open' },
    { hirer: '9847000004', skill_key: 'mason', district: 'Kollam', site_area: 'Chinnakada', full_address: 'Station Road, Chinnakada, Kollam 691001', landmark: 'Near Chinnakada Clock Tower', latitude: 8.8856, longitude: 76.5914, daily_wage: 1000, workers_needed: 2, perks: ['food'], status: 'open' },
    { hirer: '9847000004', skill_key: 'painter', district: 'Pathanamthitta', site_area: 'Thiruvalla Town', full_address: 'MC Road, Cross Junction, Thiruvalla 689101', landmark: 'Near Thiruvalla Private Bus Stand', latitude: 9.3853, longitude: 76.5748, daily_wage: 920, workers_needed: 2, perks: ['food'], status: 'open' },
    { hirer: '9847000001', skill_key: 'coconut_climber', district: 'Alappuzha', site_area: 'Cherthala Canal Rd', full_address: 'AS Road, Cherthala, Alappuzha 688524', landmark: 'Near Cherthala KSRTC Stand', latitude: 9.6844, longitude: 76.3361, daily_wage: 1050, workers_needed: 2, perks: ['food', 'transport'], status: 'open' },
    { hirer: '9847000004', skill_key: 'plumber', district: 'Kottayam', site_area: 'Nagampadam', full_address: 'SH 1, Nagampadam, Kottayam 686001', landmark: 'Near Kottayam Railway Station', latitude: 9.5981, longitude: 76.5293, daily_wage: 950, workers_needed: 1, perks: ['transport'], status: 'open' },
    { hirer: '9847000001', skill_key: 'farmhand', district: 'Idukki', site_area: 'Thodupuzha', full_address: 'Pala Road, Vengalloor, Thodupuzha, Idukki 685608', landmark: 'Near Thodupuzha Private Stand', latitude: 9.8959, longitude: 76.7184, daily_wage: 780, workers_needed: 3, perks: ['food', 'stay'], status: 'open' },
    { hirer: '9847000001', skill_key: 'farmhand', district: 'Wayanad', site_area: 'Kalpetta Estate', full_address: 'NH 766, Pinangode Road, Kalpetta, Wayanad 673121', landmark: 'Near Kalpetta Civil Station', latitude: 11.6103, longitude: 76.0825, daily_wage: 760, workers_needed: 4, perks: ['food', 'stay'], status: 'open' },
    { hirer: '9847000004', skill_key: 'electrician', district: 'Kannur', site_area: 'Fort Road', full_address: 'Fort Road, Thavakkara, Kannur 670001', landmark: 'Near Kannur City Centre', latitude: 11.8726, longitude: 75.3704, daily_wage: 960, workers_needed: 2, perks: ['transport'], status: 'open' },
    { hirer: '9847000004', skill_key: 'helper', district: 'Kasaragod', site_area: 'Kanhangad Market', full_address: 'Main Bazaar Road, Kanhangad, Kasaragod 671315', landmark: 'Near Kanhangad Railway Station', latitude: 12.3116, longitude: 75.0914, daily_wage: 740, workers_needed: 2, perks: ['food'], status: 'open' },
    { hirer: '9847000001', skill_key: 'mason', district: 'Palakkad', site_area: 'Kalpathy Junction', full_address: 'Kalpathy Agraharam Road, Palakkad 678003', landmark: 'Near Kalpathy Bridge', latitude: 10.7897, longitude: 76.6512, daily_wage: 1000, workers_needed: 1, perks: ['food', 'stay'], status: 'accepted' },
  ];

  const jobIds = [];
  for (const j of jobsInput) {
    const res = await pool.query(
      `INSERT INTO jobs (hirer_id, skill_key, district, site_area, full_address, landmark, latitude, longitude, work_date, daily_wage, workers_needed, perks, fair_wage_badge, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
      [
        userIds[j.hirer],
        j.skill_key,
        j.district,
        j.site_area,
        j.full_address,
        j.landmark,
        j.latitude,
        j.longitude,
        tomorrow,
        j.daily_wage,
        j.workers_needed,
        j.perks,
        evaluateFairWage(j.skill_key, j.daily_wage),
        j.status,
      ]
    );
    jobIds.push(res.rows[0].id);
  }

  const app1 = await pool.query(
    "INSERT INTO applications (job_id, worker_id, status) VALUES ($1, $2, 'applied') RETURNING id",
    [jobIds[0], userIds['9847000002']]
  );
  await pool.query(
    "INSERT INTO applications (job_id, worker_id, status) VALUES ($1, $2, 'applied')",
    [jobIds[0], userIds['9847000005']]
  );
  const appAccepted = await pool.query(
    "INSERT INTO applications (job_id, worker_id, status) VALUES ($1, $2, 'accepted') RETURNING id",
    [jobIds[7], userIds['9847000003']]
  );

  // Sample completed job & complaint for Rafiq -> Meera so complaint workflow is pre-populated
  const compJobRes = await pool.query(
    `INSERT INTO jobs (hirer_id, skill_key, district, site_area, work_date, daily_wage, workers_needed, perks, fair_wage_badge, status)
     VALUES ($1, 'mason', 'Ernakulam', 'Vyttila Hub Site', CURRENT_DATE - INTERVAL '3 days', 1050, 1, $2, TRUE, 'completed') RETURNING id`,
    [userIds['9847000004'], ['food']]
  );
  const compAppRes = await pool.query(
    "INSERT INTO applications (job_id, worker_id, status) VALUES ($1, $2, 'completed') RETURNING id",
    [compJobRes.rows[0].id, userIds['9847000003']]
  );

  const cmpRes = await pool.query(
    `INSERT INTO complaints (
      complaint_code, worker_id, hirer_id, job_id, application_id, category,
      description, expected_resolution, anonymous_display, status, created_at
    )
    VALUES ('CMP-1001', $1, $2, $3, $4, 'unsafe_conditions',
      'Scaffolding plank on the second floor lacked side guardrail during plastering.',
      'Install proper guardrail before resuming work.', FALSE, 'delivered', NOW() - INTERVAL '52 hours')
    RETURNING id`,
    [userIds['9847000003'], userIds['9847000004'], compJobRes.rows[0].id, compAppRes.rows[0].id]
  );

  await pool.query(
    `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, changed_by, remarks, created_at)
     VALUES
      ($1, NULL, 'submitted', $2, 'Complaint submitted by worker', NOW() - INTERVAL '52 hours'),
      ($1, 'submitted', 'delivered', $2, 'Delivered directly to job provider account', NOW() - INTERVAL '52 hours')`,
    [cmpRes.rows[0].id, userIds['9847000003']]
  );

  await pool.query(
    `INSERT INTO notifications (recipient_id, complaint_id, title, message, notification_type, is_read)
     VALUES
      ($1, $2, 'New worker complaint (CMP-1001)', 'unsafe conditions reported for mason job in Ernakulam.', 'new_complaint', FALSE),
      ($3, $2, 'Complaint delivered (CMP-1001)', 'Your safety complaint reached Meera Menon.', 'complaint_delivered', FALSE)`,
    [userIds['9847000004'], cmpRes.rows[0].id, userIds['9847000003']]
  );

  await ConfirmationCard.create({
    jobId: jobIds[7],
    applicationId: appAccepted.rows[0].id,
    hirerId: userIds['9847000001'],
    workerId: userIds['9847000003'],
    hirerLang: 'ml',
    workerLang: 'bn',
    skillKey: 'mason',
    district: 'Palakkad',
    agreedWage: 1000,
    paymentMode: 'direct_cash_or_upi',
    workDate: tomorrow,
    perks: ['food', 'stay'],
  });

  await WorkerProfile.insertMany([
    {
      userId: userIds['9847000002'],
      skills: ['painter', 'plumber'],
      homeState: 'Kerala',
      availableToday: true,
      averageRating: 4.7,
      totalRatings: 10,
      ratingBreakdown: { 5: 7, 4: 3, 3: 0, 2: 0, 1: 0 },
      topTags: ['punctual', 'skilled', 'polite'],
    },
    {
      userId: userIds['9847000003'],
      skills: ['mason', 'helper'],
      homeState: 'West Bengal',
      availableToday: true,
      averageRating: 4.9,
      totalRatings: 10,
      ratingBreakdown: { 5: 9, 4: 1, 3: 0, 2: 0, 1: 0 },
      topTags: ['hardworking', 'reliable', 'skilled'],
    },
    {
      userId: userIds['9847000005'],
      skills: ['painter', 'helper'],
      homeState: 'Odisha',
      availableToday: true,
      averageRating: 4.5,
      totalRatings: 2,
      ratingBreakdown: { 5: 1, 4: 1, 3: 0, 2: 0, 1: 0 },
      topTags: ['punctual', 'hardworking'],
    },
    {
      userId: userIds['9847000006'],
      skills: ['electrician', 'helper'],
      homeState: 'Assam',
      availableToday: true,
      averageRating: 5.0,
      totalRatings: 1,
      ratingBreakdown: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 },
      topTags: ['skilled', 'polite'],
    },
  ]);

  await WorkerReview.insertMany([
    {
      jobId: jobIds[0],
      applicationId: 9001,
      hirerId: userIds['9847000001'],
      hirerName: 'Rajan Nair',
      workerId: userIds['9847000002'],
      rating: 5,
      tags: ['punctual', 'skilled', 'polite'],
      comment: 'Clean exterior painting and neat finish around windows.',
      paymentSettledConfirmed: true,
    },
    {
      jobId: jobIds[1],
      applicationId: 9002,
      hirerId: userIds['9847000004'],
      hirerName: 'Meera Menon',
      workerId: userIds['9847000003'],
      rating: 5,
      tags: ['hardworking', 'skilled', 'reliable'],
      comment: 'Completed compound wall plastering ahead of schedule.',
      paymentSettledConfirmed: true,
    },
  ]);

  console.log('Seeded PostgreSQL & MongoDB successfully. Sample application id:', app1.rows[0].id);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
