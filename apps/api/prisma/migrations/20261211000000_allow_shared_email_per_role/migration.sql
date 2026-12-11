-- An email can now be used by different roles in the same school (the free
-- plan owner is both the admin and the only teacher) and by accounts in
-- different schools. Platform accounts keep their own app-level uniqueness.
DROP INDEX "users_email_key";

CREATE UNIQUE INDEX "users_email_schoolId_role_key" ON "users"("email", "schoolId", "role");
CREATE INDEX "users_email_idx" ON "users"("email");
