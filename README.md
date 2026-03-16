# SMPS Social Sync

A full-stack social media automation and pre-composition tool designed to generate, preview, schedule, and autonomously publish high-quality social media posts to LinkedIn and Instagram using Playwright browser automation.

## Features
- **AI-Powered Image & Caption Generation:** Generates engaging captions via SambaNova API.
- **Pixel-Perfect Templating Engine:** Overlays uploaded images seamlessly into predefined styled SMPS templates.
- **Background Cron Scheduler:** Queues and manages posts.
- **Zero-API Browser Automation:** Uses Playwright to automatically log into your real Instagram/LinkedIn accounts and publish directly via headless chromium, bypassing the need for tedious official API app approvals.
- **Real-time Status Feed:** A fully interactive "Publish via Browser" modal providing tracking for Post Now vs. Schedule options.

## Prerequisites
- Node.js (v18+)
- Playwright (installed via npx)

## Installation & Setup

### 1. Configure Environment Variables
You first need to configure your secrets for both the backend and frontend. 
Navigate to `backend` and copy the example file:
```bash
cd backend
cp .env.example .env
```
Open `backend/.env` and securely enter your values:
- `SAMBANOVA_API_KEY`: Required for AI caption generation.
- `IG_USERNAME` / `IG_PASSWORD`: Your Instagram login details.
- `LI_USERNAME` / `LI_PASSWORD`: Your LinkedIn login details.

### 2. Install Backend & Playwright
Open a terminal in the root folder, then run:

```bash
cd backend
npm install
# CRITICAL: Install Playwright Chromium so the app can spin up a headless browser.
npx playwright install chromium
```

### 3. Install Frontend
Open a new terminal tab in the root folder, then run:

```bash
cd frontend
npm install
```

## Running the Application

To run this application locally, you will need two terminal windows actively running.

### Terminal 1: Start the Backend & Scheduler
The backend server handles API endpoints, the image downloading/processing, and the **Node-Cron background scheduler** responsible for executing the Playwright browser automation.
```bash
cd backend
npm start
```
*The backend should start on port `5001`. You will see "Background scheduler started" in the logs.*

### Terminal 2: Start the Frontend React App
The Vite React application serves the UI for compositing images and queuing scheduled posts.
```bash
cd frontend
npm run dev
```
*The frontend should start on `http://localhost:5173`. Open this URL in your browser.*

## Deployment Notes
If deploying this to production (e.g., Render, Railway, DigitalOcean), ensure that the host environment supports Playwright/Puppeteer execution (meaning it has required OS-level graphics dependencies for chromium installed).
