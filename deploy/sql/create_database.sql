-- Run as postgres superuser:  psql -U postgres -f deploy/sql/create_database.sql
-- Use the same DB_NAME / DB_USER / DB_PASSWORD values as in ayon_transport.env
CREATE USER ayon_app WITH PASSWORD 'change_me';
CREATE DATABASE ayon_transport OWNER ayon_app;
GRANT ALL PRIVILEGES ON DATABASE ayon_transport TO ayon_app;
\c ayon_transport
GRANT ALL ON SCHEMA public TO ayon_app;
