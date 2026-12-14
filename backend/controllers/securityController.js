const prisma = require('../config/db');
const KeyManagementService = require('../services/keyManagementService');
const { recordTransaction } = require('../services/blockchainService');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:5001';

/**
 * List system-wide audit logs
 * GET /api/security/audit-logs
 */
async function getAuditLogs(req, res) {
  try {
    const { action, result, paperId, limit = 100 } = req.query;
    const where = {};
    if (action) where.action = action;
    if (result) where.result = result;
    if (paperId) where.paperId = paperId;

    const logs = await prisma.accessLog.findMany({
      where,
      take: Math.min(Number(limit) || 100, 500),
      orderBy: { attemptTimestamp: 'desc' },
      include: {
        user: {
          select: { id: true, username: true, fullName: true, role: true, department: true }
        },
        paper: {
          select: { id: true, title: true, subjectCode: true, status: true }
        }
      }
    });

    return res.json({ success: true, count: logs.length, logs });
  } catch (error) {
    console.error('Get Audit Logs Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve audit logs.' });
  }
}

/**
 * List security alerts
 * GET /api/security/alerts
 */
async function getSecurityAlerts(req, res) {
  try {
    const { status, severity } = req.query;
    const where = {};
    if (status) where.status = status;
    if (severity) where.severity = severity;

    const alerts = await prisma.securityAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, username: true, fullName: true, role: true }
        },
        paper: {
          select: { id: true, title: true, subjectCode: true, status: true }
        }
      }
    });

    return res.json({ success: true, count: alerts.length, alerts });
  } catch (error) {
    console.error('Get Security Alerts Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve security alerts.' });
  }
}

/**
 * Update security alert status
 * PATCH /api/security/alerts/:id
 */
async function updateAlertStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const validStatuses = ['NEW', 'INVESTIGATING', 'RESOLVED'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(', ')}`
      });
    }

    const alert = await prisma.securityAlert.update({
      where: { id },
      data: { status }
    });

    return res.json({ success: true, alert });
  } catch (error) {
    console.error('Update Alert Status Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update security alert status.' });
  }
}

/**
 * Emergency freeze a question paper
 * POST /api/security/papers/:id/freeze
 */
async function freezePaper(req, res) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const paper = await prisma.questionPaper.findUnique({ where: { id } });
    if (!paper) {
      return res.status(404).json({ success: false, message: 'Question paper not found.' });
    }

    if (paper.status === 'FROZEN') {
      return res.status(400).json({ success: false, message: 'Paper is already frozen.' });
    }

    const updatedPaper = await prisma.questionPaper.update({
      where: { id },
      data: { status: 'FROZEN' }
    });

    const freezeReason = reason?.trim() || 'Emergency freeze initiated by Security Administrator.';

    await prisma.securityAlert.create({
      data: {
        alertType: 'PAPER_FROZEN',
        severity: 'CRITICAL',
        paperId: id,
        userId: req.user.id,
        description: `Paper '${paper.subjectCode}' frozen by ${req.user.username}: ${freezeReason}`,
        status: 'NEW'
      }
    });

    await prisma.accessLog.create({
      data: {
        paperId: id,
        userId: req.user.id,
        userRole: req.user.role,
        ipAddress: req.ip || '127.0.0.1',
        action: 'EMERGENCY_FREEZE',
        result: 'GRANTED',
        denialReason: freezeReason
      }
    });

    await recordTransaction({
      paperId: id,
      action: 'FREEZE',
      userId: req.user.id,
      mspId: 'Org1MSP',
      payloadData: {
        subjectCode: paper.subjectCode,
        frozenBy: req.user.username,
        reason: freezeReason
      }
    });

    return res.json({
      success: true,
      message: `Paper '${paper.subjectCode}' has been frozen and anchored to ledger.`,
      paper: updatedPaper
    });
  } catch (error) {
    console.error('Freeze Paper Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to freeze question paper.' });
  }
}

/**
 * Revoke cryptographic key and close paper
 * POST /api/security/papers/:id/revoke-key
 */
async function revokePaperKey(req, res) {
  try {
    const { id } = req.params;
    const paper = await prisma.questionPaper.findUnique({
      where: { id },
      include: { encryptionMetadata: true }
    });

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Question paper not found.' });
    }

    const revoked = await KeyManagementService.revokeKey(id);
    if (!revoked) {
      return res.status(400).json({ success: false, message: 'No encryption key metadata found for this paper.' });
    }

    const updatedPaper = await prisma.questionPaper.update({
      where: { id },
      data: { status: 'CLOSED' }
    });

    await prisma.accessLog.create({
      data: {
        paperId: id,
        userId: req.user.id,
        userRole: req.user.role,
        ipAddress: req.ip || '127.0.0.1',
        action: 'KEY_REVOCATION',
        result: 'GRANTED',
        denialReason: 'Cryptographic key zeroed and paper closed.'
      }
    });

    await recordTransaction({
      paperId: id,
      action: 'CLOSE',
      userId: req.user.id,
      mspId: 'Org1MSP',
      payloadData: {
        subjectCode: paper.subjectCode,
        revokedBy: req.user.username,
        keyRevoked: true
      }
    });

    return res.json({
      success: true,
      message: `Encryption key for '${paper.subjectCode}' has been zeroed and revoked.`,
      paper: updatedPaper
    });
  } catch (error) {
    console.error('Revoke Key Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to revoke cryptographic key.' });
  }
}

/**
 * Run AI anomaly scan over recent access logs
 * POST /api/security/analyze-logs
 */
async function analyzeAccessLogs(req, res) {
  try {
    const recentLogs = await prisma.accessLog.findMany({
      take: 50,
      orderBy: { attemptTimestamp: 'desc' },
      include: {
        user: { select: { username: true } },
        paper: { select: { subjectCode: true } }
      }
    });

    if (recentLogs.length === 0) {
      return res.json({ success: true, scanned: 0, anomalies: [] });
    }

    const payload = {
      events: recentLogs.map((log) => ({
        log_id: log.id,
        user_id: log.user?.username || log.userId || 'UNKNOWN',
        paper_id: log.paper?.subjectCode || log.paperId || 'SYSTEM',
        role: log.userRole,
        action: log.action,
        result: log.result,
        timestamp: log.attemptTimestamp.toISOString(),
        ip_address: log.ipAddress || '127.0.0.1'
      }))
    };

    const aiResponse = await fetch(`${AI_SERVICE_URL}/detect-anomaly`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!aiResponse.ok) {
      return res.status(502).json({
        success: false,
        message: 'AI Anomaly Engine returned an error.'
      });
    }

    const aiData = await aiResponse.json();
    const flagged = aiData.anomalies || [];

    for (const item of flagged) {
      const matchedLog = recentLogs.find((l) => l.id === item.log_id);
      if (!matchedLog) continue;

      await prisma.securityAlert.create({
        data: {
          alertType: 'AI_ANOMALY',
          severity: item.severity || 'HIGH',
          paperId: matchedLog.paperId,
          userId: matchedLog.userId,
          aiAnomalyScore: item.anomaly_score,
          description: `AI Anomaly Engine (${item.reason}) flagged ${matchedLog.userRole} '${item.user_id}' on ${item.paper_id}.`,
          status: 'NEW'
        }
      });
    }

    return res.json({
      success: true,
      scanned: recentLogs.length,
      anomalies: flagged,
      modelUsed: aiData.engine || 'Isolation Forest'
    });
  } catch (error) {
    console.error('AI Analyze Logs Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to execute AI anomaly scan.'
    });
  }
}

module.exports = {
  getAuditLogs,
  getSecurityAlerts,
  updateAlertStatus,
  freezePaper,
  revokePaperKey,
  analyzeAccessLogs
};
