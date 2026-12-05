# PlacementPro — Deployment Guide

Deploy the **frontend** on Vercel and the **backend** on Render (or Railway). You’ll also need a **MySQL database** (e.g. PlanetScale or Railway MySQL).

> **Note:** If your repo root is a parent folder (e.g. `elite/`) with PlacementPro inside, set **Root Directory** to `PlacementPro` for the backend and `PlacementPro/frontend` for the frontend.

---

## 1. MySQL Database

### Option A: PlanetScale (free)

1. Go to [planetscale.com](https://planetscale.com) and create an account.
2. Create a new database (e.g. `placementpro`).
3. Open the "Connect" panel and copy the connection details.
4. PlanetScale uses a different connection format; you may need to adjust `DB_HOST`, `DB_USER`, etc. Use the host, user, and password from the "Connect with" credentials.

### Option B: Railway MySQL

1. Go to [railway.app](https://railway.app), create a project.
2. Add a **MySQL** service from the templates.
3. In **Variables**, copy the credentials (host, user, password, database name).

---

## 2. Backend (Render)

1. Push your code to GitHub.
2. Go to [dashboard.render.com](https://dashboard.render.com) → **New** → **Web Service**.
3. Connect your repo and pick the **PlacementPro** repository.
4. Configure:
   - **Root Directory**: leave empty (or `PlacementPro` if the repo root is above it)
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Add **Environment Variables**:

   | Variable      | Value                                      |
   |---------------|--------------------------------------------|
   | `NODE_ENV`    | `production`                               |
   | `BACKEND_URL` | `https://YOUR-SERVICE-NAME.onrender.com`   |
   | `JWT_SECRET`  | long random string (e.g. from 1password)   |
   | `DB_HOST`     | from PlanetScale/Railway                    |
   | `DB_USER`     | from PlanetScale/Railway                    |
   | `DB_PASSWORD` | from PlanetScale/Railway                    |
   | `DB_NAME`     | `placementpro` (or your DB name)           |
   | `DB_PORT`     | `3306`                                     |

6. Click **Create Web Service**. Wait for deploy.
7. Copy the service URL (e.g. `https://placementpro-api.onrender.com`).
8. **Important**: Set `BACKEND_URL` to this URL in the env vars, then redeploy.

### Database setup

Run the schema against your hosted MySQL. Use `database/schema.sql` and migrations (`database/migration_v2.sql` through `migration_v5.sql`) in order, either via your SQL client (PlanetScale/Railway console) or locally with `.env` pointing to the remote DB.

---

## 3. Frontend (Vercel)

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. **Add New Project** → import the PlacementPro repo.
3. Configure:
   - **Root Directory**: Click **Edit** and set to `frontend`.
   - **Framework Preset**: Other
   - **Build Command**: `npm run build`
   - **Output Directory**: `.` (current directory)
4. Add **Environment Variable**:
   - Name: `API_URL`  
   - Value: `https://YOUR-SERVICE-NAME.onrender.com` (your backend URL, no trailing slash)
5. Click **Deploy**.

Your site will be live at `https://your-project.vercel.app`.

---

## 4. Final checks

1. **CORS**: The backend allows `origin: '*'`, so the Vercel frontend can call the API.
2. **API URL**: The build step injects `API_URL` into `api-config.js`. All API calls use this URL.
3. **Render free tier**: Services can spin down after inactivity; first request may be slow.

---

## Alternative: Railway for Backend

1. Create a project at [railway.app](https://railway.app).
2. Add a **Web Service**, connect your repo, set **Root Directory** to the backend folder (or repo root if `package.json` and `server.js` are there).
3. Set **Start Command**: `npm start`.
4. Add env vars (same as Render).
5. Add MySQL from the templates if using Railway’s database.
6. Deploy and copy the public URL for `API_URL` and `BACKEND_URL`.


---

# About PlacementPro

**PlacementPro** is a web-based Placement Management Portal designed to simplify and organize placement-related activities within an educational institution.

The project aims to provide a centralized platform for managing placement information and making placement-related processes more accessible and efficient.

### Project Objectives

- Simplify placement-related activities through a centralized web platform.
- Provide a user-friendly interface.
- Store and manage application data using a MySQL database.
- Connect the frontend and backend through APIs.
- Support secure authentication using JWT.
- Provide a scalable deployment architecture.

### Technology Stack

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MySQL
- **Authentication:** JSON Web Token (JWT)
- **Frontend Deployment:** Vercel
- **Backend Deployment:** Render / Railway

### Project Structure

The application follows a frontend-backend architecture:

- **Frontend:** Handles the user interface and interactions.
- **Backend:** Processes requests and manages application logic.
- **Database:** Stores application information.
- **API Integration:** Enables communication between frontend and backend.

### Future Enhancements

- Improved placement analytics and reporting.
- Enhanced user experience and dashboard functionality.
- Additional placement management features.
- Performance and security improvements.

### Conclusion

PlacementPro aims to make placement management more organized, accessible, and efficient through a centralized web application. Its deployment architecture allows the frontend, backend, and database to operate as separate components.


