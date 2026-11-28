# 🛠️ Thozhil – Kerala Direct Labour & Skilled Hire

### Bridging the Gap Between Workers and Job Providers Through Technology

**Thozhil** is a multilingual, location-based digital employment platform designed to connect daily-wage workers, skilled professionals, and job providers across Kerala.

The platform simplifies labour hiring by allowing job providers to discover nearby workers, publish job opportunities, and communicate directly with applicants. Workers can explore local employment opportunities, apply for jobs, and connect with employers through an accessible digital platform.

Built with modern web technologies, Firebase, and a standalone polyglot backend architecture, Thozhil aims to make employment more accessible, transparent, and efficient for Kerala's local workforce.

---

## 📌 Table of Contents

- [Project Overview](#-project-overview)
- [Problem Statement](#-problem-statement)
- [Our Solution](#-our-solution)
- [Key Features](#-key-features)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Database Architecture](#-database-architecture)
- [Project Structure](#-project-structure)
- [Installation and Setup](#-installation-and-setup)
- [Environment Variables](#-environment-variables)
- [Running the Application](#-running-the-application)
- [Security](#-security)
- [Future Enhancements](#-future-enhancements)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌍 Project Overview

Kerala has a diverse workforce consisting of daily-wage labourers, skilled workers, migrant workers, and independent professionals. However, finding reliable employment or suitable workers often depends on informal networks, personal contacts, and local intermediaries.

Thozhil provides a centralized digital platform where workers and employers can connect directly.

The platform supports six languages:

| Language | Code |
|---|---|
| English | en |
| Malayalam | ml |
| Hindi | hi |
| Bengali | bn |
| Odia | or |
| Assamese | as |

This multilingual approach helps make the platform accessible to both local and interstate workers.

---

## ❗ Problem Statement

Traditional labour hiring systems face several challenges:

- Difficulty finding available and reliable workers.
- Limited access to employment opportunities for migrant workers.
- Language barriers between workers and employers.
- Lack of a centralized platform for local job listings.
- Inefficient communication between job providers and workers.
- Difficulty identifying workers based on skills and location.
- Limited transparency in job applications and hiring.

## 💡 Our Solution

Thozhil addresses these challenges through a location-aware, multilingual employment platform.

It enables:

- Workers to create profiles and showcase their skills.
- Employers to publish job opportunities.
- Location-based discovery of nearby workers and jobs.
- Direct communication between workers and job providers.
- Multilingual navigation and accessibility.
- Real-time synchronization of jobs and applications.
- Offline access to cached application content.

Our goal is to reduce the gap between people looking for work and people looking to hire.

---

## 🚀 Key Features

### 1. Multilingual User Interface
- Supports six languages.
- Rule-based static translation dictionary.
- Accessible interface for local and interstate workers.
- Language switching without AI translation dependencies.

### 2. Worker & Employer Profiles
- Worker profile creation.
- Skill and professional information.
- Location-based worker discovery.
- Dedicated user personas for workers and job providers.

### 3. Job Posting & Applications
- Employers can publish job opportunities.
- Workers can browse available jobs.
- Workers can submit applications.
- Real-time job and application synchronization.

### 4. Location-Based Job Discovery
- Interactive Google Maps integration.
- OpenStreetMap fallback using Leaflet.
- Browser-based geolocation.
- Nearby job filtering using Haversine distance calculation.
- Distance filters of 5 km, 10 km, 20 km, and 50 km.
- Google Maps directions integration.

### 5. Real-Time Communication
- Firebase Authentication with Google Sign-In.
- Real-time messaging using Cloud Firestore.
- Conversation and message management.
- Live synchronization between users.

### 6. Progressive Web Application (PWA)
- Installable web application.
- Service worker support.
- Offline caching through Workbox.
- Application manifest.
- Google Fonts runtime caching.
- Cached demo workspace using localStorage.

### 7. Standalone Polyglot Backend
- Express.js REST API.
- PostgreSQL for relational and transactional data.
- MongoDB for flexible document storage.
- JWT-based authentication.
- Password hashing using bcryptjs.

### 8. Security & Data Validation
- Firestore security rules.
- Authentication-based access control.
- Secure password hashing.
- ESLint security-rule validation.

---

## 💻 Technology Stack

### Frontend & User Interface

| Technology | Purpose |
|---|---|
| React 19 | Component-based UI development |
| TypeScript 7 | Static typing and maintainability |
| Vite 8 | Development server and production bundling |
| Tailwind CSS v4 | Responsive UI styling |
| Lucide React | Icon library |
| Motion | UI animations |
| Static i18n Dictionary | Six-language support |

### PWA & Offline Support

| Technology | Purpose |
|---|---|
| Vite PWA Plugin | Progressive Web App configuration |
| Workbox | Service worker and caching |
| Browser localStorage | Local demo workspace |
| Web App Manifest | Installable application support |

### Firebase Backend

| Technology | Purpose |
|---|---|
| Firebase Authentication | Google Sign-In |
| Cloud Firestore | Real-time NoSQL database |
| onSnapshot | Real-time data listeners |
| writeBatch | Atomic database updates |
| Server Timestamps | Consistent timestamp management |
| Firestore Security Rules | Database access control |

### Maps & Geolocation

| Technology | Purpose |
|---|---|
| Google Maps Platform | Interactive maps and location search |
| @vis.gl/react-google-maps | React Maps integration |
| Leaflet | Alternative interactive maps |
| OpenStreetMap | Map data provider |
| Browser Geolocation API | User location detection |
| Haversine Formula | Distance calculation |

### Standalone Backend API

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | REST API framework |
| PostgreSQL | Relational database |
| MongoDB | Document-oriented database |
| Mongoose | MongoDB object modeling |
| pg | PostgreSQL client |
| JWT | Token-based authentication |
| bcryptjs | Password hashing |
| CORS | Cross-origin resource sharing |
| dotenv | Environment configuration |

### Development & Build Tools

| Technology | Purpose |
|---|---|
| ESBuild | Fast bundling |
| TSX | TypeScript execution |
| TypeScript Compiler | Type checking |
| ESLint 10 | Code quality and linting |
| Firebase Security Rules Plugin | Security-rule validation |

---

## 🏗️ System Architecture

Thozhil uses a hybrid backend architecture.

The main frontend application integrates directly with Firebase for authentication, real-time messaging, job synchronization, and Firestore data operations.

Alongside this, a standalone Express.js API provides a separate backend architecture using PostgreSQL and MongoDB.

```text
                 THOZHIL PLATFORM
                        |
             React 19 + TypeScript
                        |
             Tailwind CSS + Vite
                        |
          +-------------+-------------+
          |                           |
     Firebase Services          Maps & Location
          |                           |
    +-----+------+              +-----+------+
    |            |              |            |
Authentication Firestore    Google Maps   Leaflet
                 |           Geolocation  OpenStreetMap
          +------+------+
          |             |
       Jobs         Messaging
    Applications   Conversations
                        |
             Standalone Express API
                        |
                 Node.js + Express
                        |
             +----------+----------+
             |                     |
         PostgreSQL             MongoDB
             |                     |
      Relational Data       Document Data
```

**Architecture note:** The Firebase application and Express API are separate backend paths. They should not be assumed to share authentication, data synchronization, or a unified database unless explicit integration is implemented.

---

## 🗄️ Database Architecture

### Firebase Firestore

The primary Firebase application uses the following collections:

| Collection | Description |
|---|---|
| `/users` | User account information |
| `/directory_profiles` | Worker and employer directory profiles |
| `/jobs` | Job listings |
| `/applications` | Job application records |
| `/conversations` | Messaging conversations |
| `/messages` | Individual chat messages |

### PostgreSQL

The standalone Express API uses relational tables:

| Table | Description |
|---|---|
| users | User information |
| jobs | Job records |
| applications | Application records |
| reviews | Worker and employer reviews |
| complaints | Complaint records |

### MongoDB

The standalone API uses MongoDB for flexible document storage:

- Worker profiles.
- Bilingual work confirmation cards.
- Complaint histories.

---

## 📁 Project Structure

```text
Thozhil/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   │   └── dataService.ts
│   ├── i18n.js
│   ├── App.tsx
│   └── main.tsx
│
├── public/
│   ├── icons/
│   └── manifest.json
│
├── server/
│   ├── routes/
│   ├── models/
│   ├── controllers/
│   ├── middleware/
│   └── index.js
│
├── firestore.rules
├── vite.config.ts
├── package.json
├── tsconfig.json
├── eslint.config.js
├── .env.example
└── README.md
```

*Note: This is a representative structure. Adjust it to match the actual files and directories in your repository.*

---

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have the following installed:

- Node.js (LTS recommended)
- npm
- Git
- Firebase Project
- Google Maps API Key (optional if using the fallback map)
- PostgreSQL (for the standalone API)
- MongoDB (for the standalone API)

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

```bash
cd Thozhil
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Firebase

1. Create a Firebase project.
2. Enable Google Authentication.
3. Create a Cloud Firestore database.
4. Configure Firestore security rules.
5. Add Firebase configuration to your environment variables.

### Step 4: Configure Google Maps

Create a Google Maps Platform API key and enable the required Maps and Places APIs.

Add your API key to the environment configuration.

### Step 5: Configure the Standalone Backend

Install the backend dependencies if they are maintained separately:

```bash
cd server
npm install
```

Configure PostgreSQL and MongoDB connections.

---

## 🔐 Environment Variables

Create a `.env` file in the appropriate project directory.

Example:

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=

# Google Maps
VITE_GOOGLE_MAPS_API_KEY=

# Express Backend
PORT=5000
CLIENT_URL=http://localhost:5173

# PostgreSQL
DATABASE_URL=

# MongoDB
MONGODB_URI=

# Authentication
JWT_SECRET=
```

**Important:** Never commit real credentials, private keys, database passwords, or JWT secrets to GitHub.

Restrict Google Maps API keys to the required APIs and authorized websites.

---

## ▶️ Running the Application

### Start the Frontend

From the project root:

```bash
npm run dev
```

The development server will typically run at:

```text
http://localhost:5173
```

### Build for Production

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

### Type Checking

```bash
npx tsc --noEmit
```

### Run ESLint

```bash
npx eslint .
```

### Start the Standalone Express API

From the server directory:

```bash
npx tsx index.ts
```

Use the actual server entry point and start script configured in your project.

---

## 🔒 Security

Security is an important part of the Thozhil platform.

The project incorporates:

- Firebase Authentication.
- Firestore Security Rules.
- JWT-based authentication in the standalone API.
- bcryptjs password hashing.
- Environment-based configuration.
- CORS configuration.
- ESLint security-rule validation.

**Production considerations:**

- Enforce authorization on every protected API route.
- Validate all incoming user input.
- Restrict Firestore access by authenticated user and ownership.
- Configure rate limiting and abuse protection.
- Never expose private server credentials in frontend code.
- Review database permissions before deployment.

---

## 🔮 Future Enhancements

Potential future improvements include:

- AI-powered voice-based job search.
- Voice-assisted multilingual communication.
- Worker identity and skill verification.
- Advanced employer and worker ratings.
- Digital work confirmation and attendance tracking.
- Integrated payment and wage tracking.
- Emergency worker safety and complaint management.
- Push notifications for new job opportunities.
- Improved offline-first job application support.
- Analytics dashboard for employment trends.

---

## 🎯 Project Impact

Thozhil aims to contribute to:

- Improved employment accessibility.
- Better opportunities for migrant workers.
- Reduced language barriers.
- Faster local labour recruitment.
- Direct communication between workers and employers.
- Digital inclusion for Kerala's workforce.

**Our Vision:** To build a more connected, accessible, and transparent employment ecosystem for Kerala.

---

## 🤝 Contributing

Contributions, suggestions, and improvements are welcome.

1. Fork the repository.
2. Create a new feature branch.
3. Make your changes.
4. Commit your changes.
5. Submit a pull request.

```bash
git checkout -b feature/your-feature-name
git add .
git commit -m "Add: your feature description"
git push origin feature/your-feature-name
```

---

## 📄 License

This project is currently developed as an academic/hackathon project.

Add an appropriate open-source license before allowing external reuse or redistribution.

---

<p align="center">
  <b>THOZHIL – Connecting Workers. Empowering Employment.</b>
  <br/>
  Built with technology for the people of Kerala ❤️
</p>


<img width="1920" height="938" alt="Screenshot (674)" src="https://github.com/user-attachments/assets/5ea13099-aa51-415f-a5b1-3f0f3e0c7cf8" />

<img width="1920" height="1015" alt="Screenshot (676)" src="https://github.com/user-attachments/assets/0a4ebf90-beaa-4c5a-a567-57511664d9a3" />
