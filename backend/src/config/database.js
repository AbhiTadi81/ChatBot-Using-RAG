const mongoose = require('mongoose');
const env = require('./environment');

const connectDB = async () => {
  try {
    // Configure production-ready connection options (compatible with MongoDB Atlas and local instances)
    const options = {
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      family: 4 // Use IPv4, skip trying IPv6
    };

    // Setup connection listeners once
    if (mongoose.connection.listenerCount('error') === 0) {
      mongoose.connection.on('connected', () => {
        console.log('[MongoDB] Active connection established');
      });

      mongoose.connection.on('error', (err) => {
        console.error(`[MongoDB] Runtime connection error: ${err.message}`);
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('[MongoDB] Connection lost. Mongoose will attempt to reconnect...');
      });

      mongoose.connection.on('reconnected', () => {
        console.log('[MongoDB] Successfully reconnected to cluster');
      });
    }

    const conn = await mongoose.connect(env.MONGODB_URI, options);
    console.log(`[MongoDB] Connected successfully: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`[MongoDB] Initial connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;

