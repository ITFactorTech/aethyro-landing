-- Applied live 2026-12-13. Nothing in this repo calls /graphql/v1 and the edge logs
-- showed zero GraphQL calls; dropping the extension clears 27 schema-exposure lints.
-- Rollback: create extension if not exists pg_graphql;
drop extension if exists pg_graphql;
