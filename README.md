# 🌾 Krishi Setu

### Smart Agriculture Advisory and Market Intelligence Platform for Farmers

**Connecting Farmers with Better Agricultural Information and Smarter Decisions.**

## 1. About the Project

Krishi Setu is a digital agriculture advisory and market intelligence platform designed to help farmers access important agricultural information and make more informed farming decisions through a single platform.

It brings together crop suitability, mandi prices, weather information, soil insights, government schemes, AI assistance, village-level information and agricultural machinery rental services.

## 2. 🌱 Why We Built Krishi Setu

### Why is this project needed?

Farmers often need different types of information before making farming decisions:

- Which crop may be suitable for their soil?
- Which mandi offers better prices for their crops?
- What weather conditions may affect farming?
- Which government schemes are available to them?
- Where can they get answers to farming-related questions?
- Where can they find agricultural machinery for rent?

This information is often available across different platforms and sources. Finding and understanding it can be difficult and time-consuming.

**Our aim is to bring these important agricultural services together on one platform.**

### Who Is Krishi Setu For?

- **Farmers:** To access agricultural information and decision-support services.
- **Small and Marginal Farmers:** To make useful agricultural information easier to access.
- **Agricultural Machinery Providers:** To list machinery and connect with farmers looking for rental services.
- **Agricultural Communities:** To access village-level agricultural information.

### What Problem Does It Solve?

Krishi Setu aims to reduce the gap between farmers and useful agricultural information. It helps farmers explore crop suitability, compare mandi prices, understand weather conditions, access government scheme information, ask farming-related questions through AI Sahayak and find agricultural machinery through Krishi Yantra.

## 3. 🚀 Key Features

| Module | Purpose |
|---|---|
| Smart Mandi Decision Engine | Helps farmers compare mandi prices and explore suitable markets. |
| Crop Opportunity Engine | Provides crop suitability insights using soil and agricultural information. |
| Climate Risk Engine | Helps farmers understand weather conditions and potential climate risks. |
| Yojanaye | Provides information about government schemes and farmer support programmes. |
| Village Agriculture Dashboard | Presents village-level agricultural information. |
| AI Sahayak | AI-powered assistant for farming-related questions. |
| Soil Information | Provides soil properties and soil-related assessment information. |
| Weather Information | Displays weather conditions and forecasts. |
| Krishi Yantra | Connects farmers with agricultural machinery rental providers and booking services. |

## 4. 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| JavaScript | Frontend functionality |
| Vite | Frontend development and build tool |
| Tailwind CSS | User interface styling |
| Node.js | Backend runtime |
| Express.js | Backend APIs and server |
| TypeScript | Type-safe backend development |
| MongoDB | Database |
| Mongoose | MongoDB object modelling |
| Zod | Data validation |
| Gemini API | AI Sahayak integration |
| Vitest & Supertest | Application and API testing |
| Git & GitHub | Version control and source code management |

## 5. 📂 Project File Structure

Krishi Setu is organized into separate frontend, backend and presentation directories.

```text
Krishi-Setu/
│
├── frontend/
│   └── React Application
│       ├── src/
│       │   ├── components/
│       │   ├── pages/
│       │   ├── modules/
│       │   ├── context/
│       │   └── API Integration
│       │
│       └── package.json
│
├── backend/
│   └── Express + TypeScript Application
│       ├── src/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── crop/
│       │   │   ├── mandi/
│       │   │   ├── weather/
│       │   │   ├── soil/
│       │   │   ├── schemes/
│       │   │   ├── village/
│       │   │   ├── ai/
│       │   │   ├── tasks/
│       │   │   └── notifications/
│       │   │
│       │   ├── database/
│       │   ├── middleware/
│       │   └── shared utilities
│       │
│       └── package.json
│
├── presentation/
│   └── Project presentation files
│
├── .gitignore
└── README.md
```

*Note: This is a conceptual architecture overview. Some folder names are representative; actual internal paths may differ.*

### Understanding the Frontend

The `frontend/` directory contains everything farmers see and interact with.

| Folder / Part | Responsibility |
|---|---|
| components/ | Reusable UI elements such as buttons, cards and headers. |
| pages/ | Different screens of the application. |
| modules/ | Interfaces for agricultural services. |
| context/ | Shares common application state, such as language settings. |
| API Integration | Communicates with backend APIs. |
| package.json | Stores frontend dependencies and scripts. |

### Understanding the Backend

The `backend/` directory handles application logic, API requests, authentication and database operations.

| Module | Responsibility |
|---|---|
| auth | User registration, login and authentication. |
| crop | Crop information and suitability assessments. |
| mandi | Mandi prices and market operations. |
| weather | Weather information and forecasts. |
| soil | Soil information and assessments. |
| schemes | Government scheme information. |
| village | Village-level agricultural information. |
| ai | AI Sahayak functionality. |
| tasks | Application task-related operations. |
| notifications | User notifications. |
| Krishi Yantra | Machinery listings, providers, operators and bookings. |

Other backend parts:

- **database:** Handles database connection and configuration.
- **middleware:** Handles request processing and access control.
- **shared utilities:** Contains reusable functions and common API responses.
- **package.json:** Stores backend dependencies and scripts.

## 6. 🔄 How Does Krishi Setu Work?

Example: A farmer wants to check mandi prices.

1. The farmer opens the Mandi section in the frontend.
2. React sends an API request to the backend.
3. Express receives the request and forwards it to the Mandi module.
4. The backend retrieves the required information from MongoDB.
5. The backend sends a response to the frontend.
6. React displays the mandi information to the farmer.

**In simple words:**

- Frontend = What the farmer sees.
- Backend = Application logic and processing.
- API = Communication between frontend and backend.
- Database = Where application data is stored.
- AI Integration = Helps answer farming-related questions.

## 7. ▶️ How to Run the Project

**Backend:**

```bash
cd backend
npm install
npm run dev
```

**Frontend:**

```bash
cd frontend
npm install
npm run dev
```

Configure the required environment variables and MongoDB connection before starting the application.

## 8. 🎯 Project Objective and Vision

The objective of Krishi Setu is to make agricultural information more accessible, understandable and useful for farmers.

Our vision is to support a more informed and digitally connected agricultural ecosystem by bringing agricultural advisory, market intelligence, weather awareness, government support, AI assistance and machinery rental services together.

Krishi Setu is a decision-support platform. It does not guarantee crop yields, profits or market outcomes.

## 9. 📌 Project Information

- **Project Name:** Krishi Setu
- **Official Project Title:** Smart Agriculture Advisory and Market Intelligence Platform for Farmers
- **Project Type:** B.Tech Minor Project
- **Department:** Computer Science and Engineering
- **Institution:** Oriental Institute of Science and Technology, Bhopal

---

**🌱 Krishi Setu – Bridging the Gap Between Agricultural Information and Informed Farming Decisions.**
