/**
 * ============================================================================
 * FILE: backend/src/index.ts
 * PURPOSE: Krishi Setu backend server ka main startup entrypoint.
 *
 * YE FILE KYON HAI:
 *   `app.ts` sirf Express app banata hai (taaki tests bina port khole app test
 *   kar sakein), jabki `index.ts` asli server ko boot karta hai.
 *
 * STARTUP FLOW (Step-by-Step):
 *   1. Production mein upload folder writable hai ya nahi check karta hai (`storage.service.ts`).
 *   2. MongoDB se connection banata hai (`connectDatabase`).
 *   3. Agar database khali hai toh Schemes aur Yantra Catalogue seed karta hai.
 *   4. `createApp()` se Express server start karke `config.PORT` par listen karta hai.
 *   5. SIGINT / SIGTERM aane par gracefully DB aur server band karta hai.
 * ============================================================================
 */
import { connectDatabase, disconnectDatabase } from './config/database';
import { createApp } from './app';
import { config } from './config/env';
import { ensureSchemesSeededOnEmptyDb } from './seed/seed-schemes';
import { ensureYantraCatalogueSeededOnEmptyDb } from './seed/seed-yantra-catalogue';
import { ensurePersistentStorageReady } from './modules/yantra/storage.service';

async function main() {
  // Production mein pehle upload folder check hota hai (KYC & listing images ke liye)
  if (config.NODE_ENV === 'production') {
    ensurePersistentStorageReady();
  }
  await connectDatabase();
  // Database khali hone par schemes aur Yantra master catalogue seed karein (idempotent)
  const seedStatus = await ensureSchemesSeededOnEmptyDb();
  if (seedStatus.seeded) {
    console.log(
      `🌾  Seeded ${seedStatus.inserted} curated government schemes on empty database.`
    );
  }
  const yantraSeedStatus = await ensureYantraCatalogueSeededOnEmptyDb();
  if (yantraSeedStatus.seeded && yantraSeedStatus.summary) {
    console.log(
      `🚜  Seeded ${yantraSeedStatus.summary.categoriesInserted} Yantra categories & ${yantraSeedStatus.summary.itemsInserted} reference machines.`
    );
  }
  const app = createApp();
  const server = app.listen(config.PORT, () => {
    console.log(`🌱  Krishi Setu backend running on http://localhost:${config.PORT}`);
    console.log(`   Environment : ${config.NODE_ENV}`);
    console.log(`   API base    : http://localhost:${config.PORT}/api/v1`);
    console.log(`   Health      : http://localhost:${config.PORT}/api/v1/health`);
  });

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    console.log(`\n🛑  Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      console.log('🏁  Process terminated cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
