const pool = require('../config/database');

const logAction = async (userId, action, entity = null, entityId = null, details = null, req = null) => {
  try {
    await pool.execute(
      `INSERT INTO AuditLogs (user_id, action, entity, entity_id, details, ip_address, user_agent) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId || null,
        action,
        entity || null,
        entityId || null,
        details ? JSON.stringify(details) : null,
        req ? (req.ip || req.connection?.remoteAddress) : null,
        req ? req.headers['user-agent'] : null
      ]
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

module.exports = { logAction };
