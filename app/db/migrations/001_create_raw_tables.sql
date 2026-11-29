-- Données brutes : chaque changement reçu est une ligne. Heures en UTC.

CREATE TABLE signal_values (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  time DATETIME(3) NOT NULL COMMENT 'réception par le collecteur',
  machine_id VARCHAR(64) NOT NULL,
  node_id VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  value_bool BOOLEAN NULL,
  value_num DOUBLE NULL,
  value_text TEXT NULL,
  value_json JSON NULL,
  status_code INT UNSIGNED NOT NULL,
  source_ts DATETIME(3) NULL,
  server_ts DATETIME(3) NULL,
  INDEX idx_signal_machine_node_time (machine_id, node_id, time),
  INDEX idx_signal_machine_time (machine_id, time)
);

CREATE TABLE alarm_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  time DATETIME(3) NOT NULL COMMENT 'réception par le collecteur',
  source_ts DATETIME(3) NULL,
  machine_id VARCHAR(64) NOT NULL,
  condition_id VARCHAR(512) NULL,
  alarm_identifier VARCHAR(255) NULL,
  source_name VARCHAR(255) NULL,
  message TEXT NULL,
  severity SMALLINT UNSIGNED NULL,
  active BOOLEAN NULL,
  retain BOOLEAN NULL,
  raw JSON NOT NULL,
  INDEX idx_alarm_machine_time (machine_id, time)
);

CREATE TABLE collector_status (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  time DATETIME(3) NOT NULL,
  machine_id VARCHAR(64) NOT NULL,
  state VARCHAR(32) NOT NULL,
  detail TEXT NULL,
  INDEX idx_status_machine_time (machine_id, time)
);
