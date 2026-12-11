-- ==============================================================================
-- DineFlow Microservices Platform — Isolated PostgreSQL 16 Schemas
-- Each extracted microservice owns strictly one schema and its own Flyway history.
-- ==============================================================================
CREATE SCHEMA IF NOT EXISTS media;
CREATE SCHEMA IF NOT EXISTS org;
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS menu;
CREATE SCHEMA IF NOT EXISTS orders;
CREATE SCHEMA IF NOT EXISTS billing;
CREATE SCHEMA IF NOT EXISTS payment;
CREATE SCHEMA IF NOT EXISTS reporting;
