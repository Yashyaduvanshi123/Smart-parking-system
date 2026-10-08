# Smart Parking System 🚗🅿️

A full-stack, beginner-friendly **Smart Parking System** web application built with **HTML5, Vanilla CSS, Vanilla JavaScript**, **Node.js, Express.js**, and **MySQL**. 

Designed specifically for **college projects** and **internship technical interview demonstrations**.

---

## 🌟 Features & Highlights

1. **Admin Authentication Dashboard**: Secure login for parking administrators.
2. **Real-time Parking Slot Map**: Interactive visual grid of slots (Green = Available, Red = Occupied).
3. **Vehicle Registration**: Register vehicle details (Vehicle Number, Type, Owner Name, Contact).
4. **Automated Parking Entry**: Assign available slots to registered vehicles with automatic timestamp recording.
5. **Automated Parking Exit & Billing**: Calculates exact parking duration (minutes/hours) and total fee automatically upon exit.
6. **Live Activity Records & Logs**: Detailed tabular record of entry/exit history and fees.
7. **REST APIs**: Modular Express backend endpoints with full validation & error handling.
8. **Render Cloud Ready**: Production setup with environment variables for database hosting.

---

## 🛠 Tech Stack

- **Frontend**: HTML5, Vanilla CSS3 (Glassmorphic dark design), Vanilla JavaScript (`fetch` API).
- **Backend**: Node.js, Express.js.
- **Database**: MySQL (using `mysql2` connection pool & `schema.sql`).
- **Testing**: Postman API testing collection.
- **Deployment**: Render / Railway / Aiven Cloud MySQL.

---

## 📁 Project Architecture & Folder Structure

```text
smart-parking-system/
├── config/
│   └── db.js                 # MySQL pool connection setup
├── controllers/              # REST API request handlers
│   ├── authController.js
│   ├── vehicleController.js
│   ├── slotController.js
│   ├── parkingController.js
│   └── dashboardController.js
├── routes/                   # Express routes definition
│   ├── authRoutes.js
│   ├── vehicleRoutes.js
│   ├── slotRoutes.js
│   ├── parkingRoutes.js
│   └── dashboardRoutes.js
├── public/                   # Frontend static files
│   ├── index.html            # Main Single Page Application UI
│   ├── css/
│   │   └── style.css         # Modern glassmorphism CSS
│   └── js/
│       ├── api.js            # Vanilla JS API fetch wrapper
│       └── main.js           # UI logic & DOM manipulation
├── database/
│   ├── schema.sql            # MySQL tables & initial seed data
│   └── initDb.js             # Automated database schema creator script
├── .env                      # Local environment secrets
├── .env.example              # Render environment configuration template
├── POSTMAN_COLLECTION.md     # Ready-to-use Postman test endpoints
├── server.js                 # Express application entry point
└── package.json              # Project dependencies & scripts
```

---

## 🚀 Quick Setup & How to Run Locally

### **Step 1: Clone / Open Project Directory**
Ensure Node.js and MySQL server (XAMPP / MySQL Workbench / WAMP) are installed on your computer.

### **Step 2: Install Dependencies**
```bash
npm install
```

### **Step 3: Configure Environment Variables**
Check or create `.env` file:
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=smart_parking_db
```

### **Step 4: Initialize MySQL Database Schema & Seed Data**
Ensure your local MySQL service is running, then execute:
```bash
npm run db:init
```
*(Or import `database/schema.sql` directly into MySQL Workbench / phpMyAdmin).*

### **Step 5: Start the Application**
```bash
npm start
```
Open your browser and navigate to: **`http://localhost:5000`**

- **Default Admin Credentials**:
  - **Username**: `admin`
  - **Password**: `admin123`

---

## 🎤 Interview Explanation Guide (For Fresher / Internship Viva)

When explaining this project in an interview, structure your answer in 4 parts:

1. **Problem Statement**:
   > *"Modern urban parking requires automated slot management to avoid manual record-keeping errors and eliminate congestion."*

2. **System Flow & Workflow**:
   > *"An admin logs into the dashboard. When a vehicle arrives, it is registered in MySQL. The system checks available slots and assigns an open slot, changing its status to `OCCUPIED`. When the vehicle exits, the server calculates duration in minutes and applies fee logic (e.g. ₹20 for 1st hour + ₹10/hr after), updates the record to `COMPLETED`, and returns the slot back to `AVAILABLE` status."*

3. **Database Relationships**:
   - `vehicles` table holds unique vehicle numbers.
   - `parking_slots` table stores slot numbers & `AVAILABLE`/`OCCUPIED` status.
   - `parking_records` table acts as a relational bridge connecting `vehicle_id` and `slot_id` with entry/exit timestamps.

4. **REST APIs & Error Handling**:
   > *"I built RESTful endpoints using Express.js with input validation to prevent duplicate vehicle registration, double parking, or assigning an already occupied slot."*

---

## ☁️ Deployment on Render

1. Push code repository to GitHub.
2. Create a free MySQL database on **Aiven.io**, **Railway.app**, or **Render MySQL**.
3. Create a **New Web Service** on **Render.com**.
4. Set Build Command: `npm install`
5. Set Start Command: `npm start`
6. Add Environment Variables on Render dashboard:
   - `PORT`: `5000`
   - `DB_HOST`: `<your-cloud-mysql-host>`
   - `DB_USER`: `<your-cloud-mysql-user>`
   - `DB_PASSWORD`: `<your-cloud-mysql-password>`
   - `DB_NAME`: `<your-cloud-mysql-dbname>`
