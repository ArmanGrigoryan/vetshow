-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'STAFF');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('NEW', 'CONTACTED', 'BOOKED', 'DECLINED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STAFF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "messageNo" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vet" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roleEn" TEXT NOT NULL,
    "roleNl" TEXT NOT NULL,
    "roleFr" TEXT NOT NULL,
    "bioEn" TEXT NOT NULL,
    "bioNl" TEXT NOT NULL,
    "bioFr" TEXT NOT NULL,
    "species" TEXT[],
    "weekdays" INTEGER[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Vet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Request" (
    "id" TEXT NOT NULL,
    "reqNo" SERIAL NOT NULL,
    "owner" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "petName" TEXT NOT NULL,
    "species" TEXT NOT NULL,
    "petBirth" DATE,
    "reason" TEXT NOT NULL,
    "vetId" TEXT,
    "day" DATE NOT NULL,
    "part" TEXT NOT NULL,
    "note" TEXT,
    "triage" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'NEW',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Message_messageNo_key" ON "Message"("messageNo");

-- CreateIndex
CREATE UNIQUE INDEX "Request_reqNo_key" ON "Request"("reqNo");

-- CreateIndex
CREATE INDEX "Request_status_createdAt_idx" ON "Request"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "Request" ADD CONSTRAINT "Request_vetId_fkey" FOREIGN KEY ("vetId") REFERENCES "Vet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Extra rules the database enforces itself.
ALTER TABLE "Vet" ADD CONSTRAINT "vet_days" CHECK (cardinality("weekdays") BETWEEN 1 AND 6 AND "weekdays" <@ ARRAY[1,2,3,4,5,6] AND cardinality("species") >= 1 AND "species" <@ ARRAY['DOG','CAT','RABBIT','BIRD','REPTILE']);
ALTER TABLE "Request" ADD CONSTRAINT "request_part" CHECK ("part" IN ('MORNING', 'AFTERNOON'));
ALTER TABLE "Request" ADD CONSTRAINT "request_species" CHECK ("species" IN ('DOG','CAT','RABBIT','BIRD','REPTILE'));
ALTER TABLE "Request" ADD CONSTRAINT "request_reason" CHECK ("reason" IN ('CHECKUP','VACCINATION','ILLNESS','SURGERY','OTHER'));
-- One open request per owner and pet.
CREATE UNIQUE INDEX "request_one_open" ON "Request" (lower("email"), lower("petName")) WHERE "status" IN ('NEW', 'CONTACTED');
