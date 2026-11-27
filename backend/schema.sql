CREATE DATABASE IF NOT EXISTS puertaapuerta
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE puertaapuerta;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nombre VARCHAR(80) NULL,
  telefono VARCHAR(20) NULL,
  documento VARCHAR(20) NULL,
  avatar_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_roles (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  role ENUM('admin', 'pasajero', 'conductor') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_role (user_id, role),
  CONSTRAINT fk_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fleet (
  id CHAR(36) NOT NULL PRIMARY KEY,
  conductor VARCHAR(80) NOT NULL,
  telefono VARCHAR(20) NULL,
  placa VARCHAR(10) NOT NULL,
  vehiculo VARCHAR(120) NOT NULL,
  asientos TINYINT UNSIGNED NOT NULL DEFAULT 4,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  user_id CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fleet_placa (placa),
  CONSTRAINT fk_fleet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trips (
  id CHAR(36) NOT NULL PRIMARY KEY,
  origen VARCHAR(80) NOT NULL,
  destino VARCHAR(80) NOT NULL,
  fecha DATE NOT NULL,
  hora CHAR(5) NOT NULL,
  asientos TINYINT UNSIGNED NOT NULL,
  precio INT UNSIGNED NOT NULL,
  conductor VARCHAR(80) NOT NULL,
  placa VARCHAR(10) NOT NULL,
  vehiculo VARCHAR(120) NOT NULL,
  notas VARCHAR(300) NULL,
  status ENUM('publicado', 'lleno', 'en_curso', 'finalizado', 'cancelado') NOT NULL DEFAULT 'publicado',
  driver_id CHAR(36) NULL,
  driver_incident_reason VARCHAR(32) NULL,
  driver_incident_note VARCHAR(500) NULL,
  driver_incident_at DATETIME NULL,
  driver_incident_by CHAR(36) NULL,
  created_by CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_trips_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_trips_driver FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id CHAR(36) NOT NULL PRIMARY KEY,
  trip_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  pasajero VARCHAR(80) NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  documento VARCHAR(20) NULL,
  asientos TINYINT UNSIGNED NOT NULL,
  status ENUM('confirmada', 'pagada', 'cancelada', 'no_show') NOT NULL DEFAULT 'confirmada',
  boarded_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  endpoint_hash CHAR(64) NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth VARCHAR(128) NOT NULL,
  content_encoding VARCHAR(32) NOT NULL DEFAULT 'aesgcm',
  user_agent VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_push_endpoint (endpoint_hash),
  KEY idx_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS push_departure_log (
  id CHAR(36) NOT NULL PRIMARY KEY,
  trip_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_push_departure (trip_id, user_id),
  CONSTRAINT fk_push_log_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  CONSTRAINT fk_push_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO trips (id, origen, destino, fecha, hora, asientos, precio, conductor, placa, vehiculo, notas)
SELECT * FROM (
  SELECT
    '11111111-1111-4111-8111-111111111111' AS id,
    'Bogotá' AS origen,
    'Medellín' AS destino,
    DATE_ADD(CURDATE(), INTERVAL 1 DAY) AS fecha,
    '06:00' AS hora,
    4 AS asientos,
    95000 AS precio,
    'Carlos Ramírez' AS conductor,
    'ABC123' AS placa,
    'Renault Logan' AS vehiculo,
    'Salida puntual desde Terminal Norte.' AS notas
  UNION ALL
  SELECT '22222222-2222-4222-8222-222222222222', 'Medellín', 'Cali', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '08:30', 3, 110000, 'Mariana López', 'XYZ789', 'Toyota Corolla', NULL
  UNION ALL
  SELECT '33333333-3333-4333-8333-333333333333', 'Bogotá', 'Bucaramanga', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '05:00', 4, 130000, 'Andrés Patiño', 'JKL456', 'Chevrolet Spark GT', NULL
  UNION ALL
  SELECT '44444444-4444-4444-8444-444444444444', 'Cartagena', 'Barranquilla', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00', 4, 45000, 'Luisa Pérez', 'MNO321', 'Mazda 2', NULL
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM trips LIMIT 1);
