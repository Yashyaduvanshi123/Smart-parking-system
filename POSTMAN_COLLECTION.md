# Postman API Testing Guide - Smart Parking System

Base URL: `http://localhost:5000/api`

---

## 1. Admin Authentication
### **Endpoint**: `POST /auth/login`
- **Description**: Authenticate admin user
- **Headers**: `Content-Type: application/json`
- **Request Body**:
```json
{
  "username": "admin",
  "password": "admin123"
}
```
- **Example Response (200 OK)**:
```json
{
  "success": true,
  "message": "Login successful!",
  "admin": {
    "id": 1,
    "username": "admin"
  }
}
```

---

## 2. Dashboard Statistics
### **Endpoint**: `GET /dashboard/stats`
- **Description**: Get summary numbers for dashboard cards
- **Example Response (200 OK)**:
```json
{
  "success": true,
  "stats": {
    "total_slots": 10,
    "available_slots": 10,
    "occupied_slots": 0,
    "total_vehicles": 2,
    "active_parkings": 0
  }
}
```

---

## 3. Parking Slot Management

### **A. Get All Parking Slots**
- **Endpoint**: `GET /slots`
- **Description**: Returns all slots with status (`AVAILABLE` / `OCCUPIED`)
- **Example Response (200 OK)**:
```json
{
  "success": true,
  "count": 10,
  "slots": [
    {
      "id": 1,
      "slot_number": "A-101",
      "slot_type": "Four Wheeler",
      "status": "AVAILABLE"
    }
  ]
}
```

### **B. Create New Parking Slot**
- **Endpoint**: `POST /slots`
- **Description**: Add a new parking slot
- **Request Body**:
```json
{
  "slot_number": "A-106",
  "slot_type": "Four Wheeler"
}
```

---

## 4. Vehicle Management

### **A. Register New Vehicle**
- **Endpoint**: `POST /vehicles`
- **Description**: Register a vehicle with owner details
- **Request Body**:
```json
{
  "vehicle_number": "MH-12-AB-1234",
  "vehicle_type": "Car",
  "owner_name": "John Doe",
  "owner_contact": "9876543210"
}
```

### **B. Get All Registered Vehicles**
- **Endpoint**: `GET /vehicles`

### **C. Get Vehicle By ID**
- **Endpoint**: `GET /vehicles/1`

---

## 5. Parking Entry & Exit Operations

### **A. Vehicle Entry (Park Vehicle)**
- **Endpoint**: `POST /parking/entry`
- **Description**: Assign an available slot to a vehicle and start entry timestamp
- **Request Body**:
```json
{
  "vehicle_id": 1,
  "slot_id": 1
}
```
- **Example Response (201 Created)**:
```json
{
  "success": true,
  "message": "Vehicle successfully parked in Slot \"A-101\"!",
  "parking_record": {
    "id": 1,
    "vehicle_id": 1,
    "slot_id": 1,
    "slot_number": "A-101",
    "entry_time": "2026-10-06T12:00:00.000Z",
    "status": "PARKED"
  }
}
```

### **B. Vehicle Exit & Checkout**
- **Endpoint**: `POST /parking/exit`
- **Description**: Record exit timestamp, calculate parking duration & fee, and free up slot back to `AVAILABLE`
- **Request Body**:
```json
{
  "record_id": 1
}
```
- **Example Response (200 OK)**:
```json
{
  "success": true,
  "message": "Vehicle \"MH-12-AB-1234\" exited slot \"A-101\"!",
  "receipt": {
    "record_id": 1,
    "vehicle_number": "MH-12-AB-1234",
    "slot_number": "A-101",
    "entry_time": "2026-10-06T12:00:00.000Z",
    "exit_time": "2026-10-06T13:15:00.000Z",
    "duration_minutes": 75,
    "parking_fee": 30
  }
}
```

### **C. Get All Parking Records**
- **Endpoint**: `GET /parking/records`
