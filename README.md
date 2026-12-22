# SocialPlanet — Mini Social Post App (3W Internship Assignment)

A complete, production-ready full-stack **Mini Social Post Application** inspired by the TaskPlanet social feed. Built with **React (Vite)**, **Node.js + Express**, **MongoDB + Mongoose**, **JWT + bcrypt**, **Cloudinary / Multer**, and clean **plain CSS** (no Tailwind CSS).

---

## Features Implemented

### Core Features
- **Authentication**: Signup (name, email, password), Login, JWT-based sessions, bcrypt password hashing, protected routes, persistent auth state via `AuthContext`.
- **Create Post**: Post text, an image, or both (at least one required). Supports **Cloudinary** (recommended for production) with automatic **Multer local disk fallback** (`/uploads`) for effortless local development.
- **Public Feed**: Reverse chronological feed (newest first) showing author name & avatar, post text, post image, like count, comment count, and relative timestamps (`"2 hours ago"`).
- **Like System**: Toggle like/unlike with instant optimistic UI feedback, stores both `likes` (`[ObjectId]`) and `likedUsernames` (`[String]`) in MongoDB, highlights liked state, and shows a clickable modal of everyone who liked the post.
- **Comment System**: Add comments storing `user`, `username`, `text`, and `createdAt`. Expandable inline comments plus a full **Comments Modal** view with instant updates.

### Bonus Features
- Relative timestamps with full date/time hover tooltips
- Live image preview before uploading + full-screen image lightbox
- Edit & delete own posts (with image replacement/removal and automatic asset cleanup)
- Delete own comments (or any comment on your own post)
- Pagination (`Load more posts` with live post counts)
- Search users in the top navbar + filter feed posts by keyword
- User profile pages (`/profile` and `/profile/:userId`) showing stats (Posts, Likes Received, Comments) and user posts
- Responsive layout with a TaskPlanet-inspired mobile bottom navigation bar
- Loading skeletons, form validation, centralized error handling, and toast notifications

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router v6, Axios, Lucide Icons, React Hot Toast |
| Styling | Plain CSS with CSS custom properties (**no Tailwind CSS**) |
| Backend | Node.js, Express 4 |
| Database | MongoDB + Mongoose 8 (**only 2 collections**: `users` and `posts`) |
| Auth | JSON Web Tokens (`jsonwebtoken`) + `bcryptjs` |
| Image Storage | Cloudinary (preferred) with Multer local disk fallback |

---

## Project Structure

```text
├── client/                     # React (Vite) frontend
│   ├── public/
│   ├── src/
│   │   ├── api/                # Axios instance & interceptors
│   │   ├── components/         # Navbar, PostCard, CreatePostCard, Modals, Avatar, etc.
│   │   ├── context/            # AuthContext (JWT & user state)
│   │   ├── pages/              # FeedPage, LoginPage, SignupPage, ProfilePage
│   │   ├── styles/             # Plain CSS design system & component styles
│   │   ├── utils/              # Relative time, initials, avatar colors, URL helper
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json             # SPA rewrite rule for Vercel
│   └── vite.config.js          # Dev proxy for /api and /uploads
├── server/                     # Node.js + Express backend
│   ├── config/                 # MongoDB & Cloudinary config
│   ├── controllers/            # authController, postController
│   ├── middleware/             # auth (protect/optionalAuth), upload (Multer), errorHandler
│   ├── models/                 # User.js & Post.js (only 2 collections)
│   ├── routes/                 # authRoutes, postRoutes
│   ├── uploads/                # Local Multer fallback directory
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── .gitignore
└── README.md
```

---

## Database Schema (2 Collections Only)

### 1. `users`
- `name` (`String`, required)
- `email` (`String`, unique, required, lowercase)
- `password` (`String`, bcrypt-hashed, `select: false`)
- `createdAt` (`Date`)

### 2. `posts`
- `user` (`ObjectId`, ref `User`, required)
- `text` (`String`, optional, max 2000 chars)
- `image` (`String`, optional URL)
- `imagePublicId` (`String`, internal metadata for Cloudinary cleanup, `select: false`)
- `likes` (`[ObjectId]`, ref `User`)
- `likedUsernames` (`[String]`, synced with `likes`)
- `comments` (`[{ user: ObjectId, username: String, text: String, createdAt: Date }]`)
- `createdAt` (`Date`)

---

## Environment Variables

### Server (`server/.env`)
Copy `server/.env.example` to `server/.env`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/mini_social_post?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret_key_at_least_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Optional (recommended for production): leave blank to use local Multer storage (/uploads)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

### Client (`client/.env`)
Copy `client/.env.example` to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running Locally

### Prerequisites
- Node.js v18+ and npm
- MongoDB Atlas connection URI **or** local MongoDB instance
- *(Optional)* Cloudinary account for cloud image hosting

### 1. Start the Backend
```bash
cd server
cp .env.example .env      # On Windows PowerShell: Copy-Item .env.example .env
# Edit .env and add your MONGO_URI and a strong JWT_SECRET
npm install
npm run dev
```
The backend will start at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### 2. Start the Frontend
Open a second terminal:
```bash
cd client
cp .env.example .env      # On Windows PowerShell: Copy-Item .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## API Endpoints

### Auth & Users (`/api/auth`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | Register a new user and return JWT |
| `POST` | `/api/auth/login` | Public | Login with email/password and return JWT |
| `GET` | `/api/auth/me` | Private | Get current user and stats |
| `GET` | `/api/auth/users/search?q=` | Public | Search users by name |
| `GET` | `/api/auth/users/:id` | Public | Get user public profile & stats |

### Posts (`/api/posts`)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/posts?page=1&limit=10&userId=&search=` | Public | Paginated public feed (newest first) |
| `GET` | `/api/posts/:id` | Public | Get a single post |
| `POST` | `/api/posts` | Private | Create post (`multipart/form-data`: `text`, `image`) |
| `PUT` | `/api/posts/:id` | Private (owner) | Edit own post / replace or remove image |
| `DELETE` | `/api/posts/:id` | Private (owner) | Delete own post |
| `PATCH` | `/api/posts/:id/like` | Private | Toggle like / unlike on a post |
| `POST` | `/api/posts/:id/comments` | Private | Add a comment (`{ text }`) |
| `DELETE` | `/api/posts/:id/comments/:commentId` | Private | Delete own comment (or post owner) |

---

## Deployment Guide

### 1. Database — MongoDB Atlas
1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with a strong password.
3. Under **Network Access**, allow access from anywhere (`0.0.0.0/0`) so Render can connect.
4. Click **Connect → Drivers** and copy your connection string into `MONGO_URI`.

### 2. Backend — Render
1. Push this repository to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) connected to your repo.
3. Configure:
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Add environment variables:
   - `NODE_ENV=production`
   - `MONGO_URI=<your Atlas URI>`
   - `JWT_SECRET=<long random string>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` *(strongly recommended on Render because local disk storage is ephemeral)*
5. Deploy and copy your Render URL (e.g., `https://socialplanet-api.onrender.com`).

### 3. Frontend — Vercel (or Netlify)
1. Import your GitHub repo on [Vercel](https://vercel.com).
2. Configure:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add environment variable:
   - `VITE_API_URL=https://<your-render-app>.onrender.com/api`
4. Deploy! (`client/vercel.json` is already included to handle client-side routes.)
5. Make sure the backend's `CLIENT_URL` matches your deployed Vercel URL (no trailing slash).

*(For Netlify, set Base directory to `client`, Build command `npm run build`, Publish directory `dist`, add `VITE_API_URL`, and configure a `_redirects` rule `/* /index.html 200`.)*

---

## License
Built as part of the **3W Full Stack Internship Assignment**.
