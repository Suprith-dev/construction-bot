const logger = require('../utils/logger');
const {
  getAllClients,
  createClientService,
  importClientsFromCSV,
  updateClientService,
  deleteClientService
} = require('../services/clientService');

async function getClients(req, res) {
  try {
    const { page = 1, limit = 50, status, search, projectId } = req.query;
    const filters = { status, search, projectId };
    const result = await getAllClients(filters, parseInt(page), parseInt(limit));
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    logger.error('[API] getClients failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function createClient(req, res) {
  try {
    const newClient = await createClientService(req.body);
    return res.status(201).json({ success: true, client: newClient });
  } catch (err) {
    logger.error('[API] createClient failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function importClients(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No file uploaded' });
  }

  try {
    const result = await importClientsFromCSV(req.file.path);
    return res.status(200).json({
      success: true,
      message: `Imported ${result.processed} clients`,
      ...result
    });
  } catch (err) {
    logger.error('[API] importClients failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function updateClient(req, res) {
  try {
    const { id } = req.params;
    const client = await updateClientService(id, req.body);
    return res.status(200).json({ success: true, client });
  } catch (err) {
    logger.error('[API] updateClient failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function deleteClient(req, res) {
  try {
    const { id } = req.params;
    await deleteClientService(id);
    return res.status(200).json({ success: true, message: 'Client deleted' });
  } catch (err) {
    logger.error('[API] deleteClient failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function sendTestMessage(req, res) {
  try {
    const { id } = req.params;
    const { sendSingleUpdate } = require('../services/broadcastService');
    await sendSingleUpdate(id, '🚀 BuildTrack: This is a manual test message for your WhatsApp connection.');
    return res.status(200).json({ success: true, message: 'Test message sent' });
  } catch (err) {
    logger.error('[API] sendTestMessage failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getClients, createClient, importClients, updateClient, deleteClient, sendTestMessage };
