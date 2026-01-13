import axios from 'axios';
import { retryWithBackoff } from '../../utils/api-retry.js';
import { logError, logInfo, sanitizeForLogging } from '../../utils/logger.js';

const BASE_URL = 'https://services.leadconnectorhq.com';

// Helper function to get env vars (reads them dynamically, not at module load time)
function getGHLConfig() {
  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!apiKey) {
    throw new Error('GHL_API_KEY is not configured. Please set it in your .env file.');
  }

  if (!locationId) {
    throw new Error('GHL_LOCATION_ID is not configured. Please set it in your .env file.');
  }
  
  return { apiKey, locationId };
}

export async function ghlApiRequest(method, endpoint, data = null) {
  const { apiKey: GHL_API_KEY, locationId } = getGHLConfig();

  // For Private Integration Tokens, add locationId as query parameter for GET requests
  // and ensure it's in the body for POST/PUT requests
  // NOTE: Calendar endpoints do NOT need locationId - calendar ID already identifies the location
  let fullEndpoint = endpoint;
  const isGetRequest = method.toUpperCase() === 'GET';
  const isCalendarEndpoint = endpoint.includes('/calendars/');
  const isOAuthEndpoint = endpoint.startsWith('/oauth/');
  
  // Add locationId to GET requests (except calendar and OAuth endpoints)
  if (isGetRequest && !endpoint.includes('locationId') && !isOAuthEndpoint && !isCalendarEndpoint) {
    const separator = endpoint.includes('?') ? '&' : '?';
    fullEndpoint = `${endpoint}${separator}locationId=${locationId}`;
  }

  const url = `${BASE_URL}${fullEndpoint}`;
  const config = {
    method,
    url,
    headers: {
      'Authorization': `Bearer ${GHL_API_KEY}`,
      'Version': '2021-07-28',
      'Content-Type': 'application/json'
    },
    timeout: 30000 // 30 second timeout
  };

  if (data) {
    config.data = data;
  }

  // Use retry logic for API calls
  try {
    const response = await retryWithBackoff(
      () => axios(config),
      {
        maxRetries: 3,
        initialDelay: 1000,
        maxDelay: 10000,
        shouldRetry: (error) => {
          // Retry on network errors, 5xx, or 429 (rate limit)
          if (!error.response) return true;
          const status = error.response.status;
          return status >= 500 || status === 429;
        }
      }
    );
    
    logInfo('GHL API request successful', {
      method,
      endpoint: endpoint.substring(0, 100), // Limit log size
      status: response.status
    });
    
    return response.data;
  } catch (error) {
    if (error.response) {
      const status = error.response.status;
      const errorData = sanitizeForLogging(error.response.data);
      
      logError('GHL API Error', error, {
        method,
        endpoint: endpoint.substring(0, 100),
        status,
        errorData
      });
      
      // Don't retry 4xx errors (client errors)
      if (status >= 400 && status < 500) {
        const clientError = new Error(`GHL API Client Error: ${status} - ${JSON.stringify(errorData)}`);
        // Preserve errorData for downstream error handling
        clientError.errorData = errorData;
        clientError.response = error.response;
        throw clientError;
      }
      
      const serverError = new Error(`GHL API Error: ${status} - ${JSON.stringify(errorData)}`);
      serverError.errorData = errorData;
      serverError.response = error.response;
      throw serverError;
    }
    
    logError('GHL API Network Error', error, {
      method,
      endpoint: endpoint.substring(0, 100)
    });
    
    throw error;
  }
}

