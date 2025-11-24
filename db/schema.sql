-- Schema for Invisibill (adapted from your submission)
-- Creates a database and tables used by the Node app and DBMS report

DROP DATABASE IF EXISTS invisibill;
CREATE DATABASE invisibill;
USE invisibill;

-- Users table (keeps name and first/last for compatibility)
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  first_name VARCHAR(50),
  last_name VARCHAR(50),
  name VARCHAR(101),
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(20)
);

-- Categories (optional lookup)
CREATE TABLE IF NOT EXISTS categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) UNIQUE NOT NULL
);

-- Subscriptions table used by the Node app
CREATE TABLE IF NOT EXISTS subscriptions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  category_id INT,
  category VARCHAR(50),
  name VARCHAR(100) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  billing_cycle VARCHAR(10) CHECK (billing_cycle IN ('Monthly','Annually')) NOT NULL DEFAULT 'Monthly',
  start_date DATE,
  next_due_date DATE,
  recurrence VARCHAR(50),
  status VARCHAR(10) CHECK (status IN ('Active','Canceled','Paused')) NOT NULL DEFAULT 'Active',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- Payment records (weak entity)
CREATE TABLE IF NOT EXISTS payment_records (
  subscription_id INT NOT NULL,
  payment_date DATE NOT NULL,
  amount_paid DECIMAL(10,2) NOT NULL,
  payment_mode VARCHAR(50),
  PRIMARY KEY (subscription_id, payment_date),
  FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  subscription_id INT,
  type VARCHAR(50),
  message VARCHAR(255) NOT NULL,
  date_sent TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_read BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL
);

