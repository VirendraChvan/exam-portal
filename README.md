# Exam Portal

A comprehensive Exam Portal application featuring a modern React frontend and a powerful FastAPI backend. This platform supports candidate examinations, live proctoring, and automated question generation from documents.

## 🚀 Features

- **Candidate Portal**: Seamless exam-taking interface for candidates.
- **Live Proctoring**: Integrated webcam support and WebRTC (`simple-peer`) for real-time monitoring and proctoring.
- **AI Question Generation**: Automated question extraction and generation from PDF, DOCX, and Excel files.
- **Role-based Authentication**: Secure JWT-based authentication system for different user roles (e.g., candidate, supervisor, admin).
- **Modern UI**: Built with React, Vite, and Redux Toolkit for state management, featuring toasts and lucide icons.

## 💻 Tech Stack

### Frontend
- **Framework**: React 19 with TypeScript
- **Build Tool**: Vite
- **State Management**: Redux Toolkit & React-Redux
- **Routing**: React Router DOM
- **Proctoring/Media**: React Webcam, Simple Peer (WebRTC)
- **HTTP Client**: Axios

### Backend
- **Framework**: FastAPI (Python)
- **Database**: PostgreSQL (with `asyncpg`) & SQLAlchemy 2.0
- **Migrations**: Alembic
- **Caching**: Redis
- **Authentication**: Passlib (Bcrypt), Python-JOSE (JWT)
- **Document Processing**: PyPDF, Python-docx, OpenPyXL

## 🛠️ Prerequisites

Before you begin, ensure you have met the following requirements:
- **Node.js** (v18 or higher recommended)
- **Python** (v3.10 or higher)
- **PostgreSQL** database instance
- **Redis** server running

## 📦 Installation & Setup

### 1. Clone the repository
```bash
git clone https://github.com/VirendraChvan/exam-portal.git
cd exam-portal
```

### 2. Backend Setup
Navigate to the backend directory and set up the Python environment:
```bash
cd backend
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

**Environment Variables:**
Copy the `.env.example` file to `.env` and update the necessary variables:
```bash
cp .env.example .env
```
*(Make sure to configure your database URL, Redis URL, and JWT secret key).*

**Run the Backend:**
```bash
uvicorn app.main:app --reload
```
The API will be available at `http://localhost:8000`. You can view the interactive API documentation at `http://localhost:8000/docs`.

### 3. Frontend Setup
Navigate to the frontend directory and install the Node dependencies:
```bash
cd ../frontend
npm install
```

**Run the Frontend:**
```bash
npm run dev
```
The application will be available at `http://localhost:5173`.

## 📄 License
This project is proprietary and confidential.
