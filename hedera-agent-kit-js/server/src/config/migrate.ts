#!/usr/bin/env node

import { db } from './database.js';

async function migrate() {
  try {
    console.log('🔄 Running database migrations...');
    
    // The database initialization happens automatically when the db instance is created
    // This script is mainly for future migrations
    
    const stats = await db.getStats();
    
    console.log('✅ Migration completed successfully!');
    console.log('📊 Database stats:');
    console.log(`   • Total sessions: ${stats.totalSessions}`);
    console.log(`   • Total messages: ${stats.totalMessages}`);
    console.log(`   • Unique users: ${stats.uniqueUsers}`);
    console.log(`   • Success rate: ${stats.successRate?.toFixed(2) ?? 0}%`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrate().then(() => {
    process.exit(0);
  });
}

export { migrate };

