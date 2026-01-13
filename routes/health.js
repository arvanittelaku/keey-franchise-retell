export function handleHealthCheck(req, res) {
  // Set header to bypass ngrok browser warning for health checks
  res.setHeader('ngrok-skip-browser-warning', 'true');
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'KEEY Franchise Voice Agent'
  });
}

