-- AlterTable
ALTER TABLE "User" ADD COLUMN     "colorMode" TEXT NOT NULL DEFAULT 'system',
ADD COLUMN     "hiddenSections" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'forest';
