-- SmartWater ERP v1.0 — Development & Testing Databases Initialization
-- NEVER run this script against Production.

CREATE DATABASE IF NOT EXISTS `smartwater_dev`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS `smartwater_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

GRANT ALL PRIVILEGES ON `smartwater_dev`.* TO 'smartwater_app'@'%';
GRANT ALL PRIVILEGES ON `smartwater_test`.* TO 'smartwater_app'@'%';
-- Allow Prisma Migrate shadow database creation in local dev/test only
GRANT CREATE, DROP, REFERENCES, INDEX, ALTER ON *.* TO 'smartwater_app'@'%';
FLUSH PRIVILEGES;
