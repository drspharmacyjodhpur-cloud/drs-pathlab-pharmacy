
-- DRS CONSULT DOCTORS DATABASE
-- Migration 0005

CREATE TABLE IF NOT EXISTS doctors (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  qualification TEXT NOT NULL,
  specialty TEXT NOT NULL,
  registration_number TEXT NOT NULL UNIQUE,
  registration_council TEXT,
  experience_years INTEGER NOT NULL DEFAULT 0,
  bio TEXT,
  profile_image_url TEXT,
  chat_fee REAL NOT NULL DEFAULT 0,
  video_fee REAL NOT NULL DEFAULT 0,
  chat_enabled INTEGER NOT NULL DEFAULT 1,
  video_enabled INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','approved','rejected','inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_doctors_status
ON doctors(status);

CREATE INDEX IF NOT EXISTS idx_doctors_specialty
ON doctors(specialty);

CREATE TABLE IF NOT EXISTS consultation_bookings (
  id TEXT PRIMARY KEY,
  doctor_id TEXT NOT NULL,
  customer_id TEXT,
  patient_name TEXT NOT NULL,
  patient_phone TEXT NOT NULL,
  consultation_mode TEXT NOT NULL
    CHECK(consultation_mode IN ('chat','video')),
  appointment_at TEXT NOT NULL,
  consultation_fee REAL NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK(payment_status IN ('pending','paid','failed','refunded')),
  booking_status TEXT NOT NULL DEFAULT 'pending'
    CHECK(booking_status IN ('pending','confirmed','completed','cancelled')),
  payment_provider TEXT,
  payment_order_id TEXT UNIQUE,
  payment_reference TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(doctor_id) REFERENCES doctors(id),
  FOREIGN KEY(customer_id) REFERENCES customers(id)
);

CREATE INDEX IF NOT EXISTS idx_consult_bookings_doctor
ON consultation_bookings(doctor_id);

CREATE INDEX IF NOT EXISTS idx_consult_bookings_customer
ON consultation_bookings(customer_id);

CREATE INDEX IF NOT EXISTS idx_consult_bookings_status
ON consultation_bookings(payment_status,booking_status);

CREATE TABLE IF NOT EXISTS consultation_messages (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  sender_type TEXT NOT NULL
    CHECK(sender_type IN ('patient','doctor','admin')),
  sender_id TEXT NOT NULL,
  message_text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT,
  FOREIGN KEY(booking_id)
    REFERENCES consultation_bookings(id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_consult_messages_booking
ON consultation_messages(booking_id,created_at);
