-- Install defaults once. Seeding demo data must never restore revoked permissions.
CREATE TABLE "RolePolicy" (
    "role" "Role" PRIMARY KEY,
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    CONSTRAINT "RolePolicy_known_permissions" CHECK (
        "permissions" <@ ARRAY['patients.create', 'patients.edit', 'patients.delete']::TEXT[]
    )
);

INSERT INTO "RolePolicy" ("role", "permissions") VALUES
    ('ADMIN', ARRAY['patients.create', 'patients.edit', 'patients.delete']),
    ('USER', ARRAY[]::TEXT[]);

ALTER TABLE "User" ADD CONSTRAINT "User_role_fkey"
    FOREIGN KEY ("role") REFERENCES "RolePolicy"("role")
    ON DELETE RESTRICT ON UPDATE RESTRICT;
