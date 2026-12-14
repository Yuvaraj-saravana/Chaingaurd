const express = require('express');
const router = express.Router();

const authenticate = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const {
  getAuditLogs,
  getSecurityAlerts,
  updateAlertStatus,
  freezePaper,
  revokePaperKey,
  analyzeAccessLogs
} = require('../controllers/securityController');

router.use(authenticate);

// Audit logs & alerts viewable by ADMIN and CONTROLLER
router.get('/audit-logs', roleGuard(['ADMIN', 'CONTROLLER']), getAuditLogs);
router.get('/alerts', roleGuard(['ADMIN', 'CONTROLLER']), getSecurityAlerts);
router.patch('/alerts/:id', roleGuard(['ADMIN']), updateAlertStatus);

// Emergency freeze & post-exam key revocation
router.post('/papers/:id/freeze', roleGuard(['ADMIN', 'CONTROLLER']), freezePaper);
router.post('/papers/:id/revoke-key', roleGuard(['ADMIN']), revokePaperKey);

// AI Anomaly Engine scan
router.post('/analyze-logs', roleGuard(['ADMIN']), analyzeAccessLogs);

module.exports = router;
