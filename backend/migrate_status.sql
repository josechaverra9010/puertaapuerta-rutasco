USE puertaapuerta;

ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS status ENUM('publicado', 'lleno', 'en_curso', 'finalizado', 'cancelado') NOT NULL DEFAULT 'publicado';

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS status ENUM('confirmada', 'pagada', 'cancelada', 'no_show') NOT NULL DEFAULT 'confirmada';
