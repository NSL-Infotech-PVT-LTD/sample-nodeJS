const axios = require("axios");

/**
 * Get driving distance & duration (ETA) between two lat/lon points
 * Uses Google Distance Matrix API
 */
async function getDistanceAndDurationByCoords(originLat, originLng, destLat, destLng) {
  try {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      throw new Error("Google Maps API key not configured");
    }

    const origins = `${originLat},${originLng}`;
    const destinations = `${destLat},${destLng}`;

    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origins}&destinations=${destinations}&key=${apiKey}`;

    // Configure axios with timeout and retry logic
    const axiosConfig = {
      timeout: 10000, // 10 seconds timeout
      headers: {
        'User-Agent': 'RentNDeliver-API/1.0'
      }
    };

    const response = await axios.get(url, axiosConfig);

    if (
      !response.data.rows ||
      !response.data.rows[0] ||
      response.data.rows[0].elements[0].status !== "OK"
    ) {
      throw new Error("No route found between locations");
    }

    const element = response.data.rows[0].elements[0];

    return {
      origin: { lat: originLat, lng: originLng },
      destination: { lat: destLat, lng: destLng },
      distanceKm: parseFloat((element.distance.value / 1000).toFixed(2)), // meters → km
      distanceMiles: parseFloat((element.distance.value / 1609.34).toFixed(2)), // meters → miles
      durationMin: parseFloat((element.duration.value / 60).toFixed(1)), // seconds → minutes
    };
  } catch (error) {
    console.error("Error in getDistanceAndDurationByCoords:", error.message);
    
    // Handle specific error types
    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      throw new Error("Request timeout - Google Maps API is not responding. Please try again later.");
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      throw new Error("Network error - Cannot connect to Google Maps API. Check your internet connection.");
    } else if (error.response && error.response.status === 429) {
      throw new Error("Rate limit exceeded - Too many requests to Google Maps API. Please wait before trying again.");
    } else if (error.response && error.response.status === 403) {
      throw new Error("API key error - Invalid or expired Google Maps API key.");
    } else if (error.response && error.response.status >= 500) {
      throw new Error("Google Maps API server error. Please try again later.");
    }
    
    throw new Error("Failed to calculate distance and ETA");
  }
}

/**
 * Retry wrapper for the distance calculation with exponential backoff
 */
async function getDistanceAndDurationByCoordsWithRetry(originLat, originLng, destLat, destLng, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await getDistanceAndDurationByCoords(originLat, originLng, destLat, destLng);
    } catch (error) {
      if (attempt === maxRetries) {
        throw error; // Re-throw on final attempt
      }
      
      // Wait before retrying (exponential backoff)
      const waitTime = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
      console.log(`Distance calculation attempt ${attempt} failed, retrying in ${waitTime}ms...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }
}

/**
 * Calculate air distance (great-circle) in miles between two coordinates
 */
function getAirDistanceByCoords(originLat, originLng, destLat, destLng) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const R = 3958.8; // Earth radius in miles

  const φ1 = toRadians(originLat);
  const φ2 = toRadians(destLat);
  const Δφ = toRadians(destLat - originLat);
  const Δλ = toRadians(destLng - originLng);

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distanceMiles = parseFloat((R * c).toFixed(2));
  return {
    origin: { lat: originLat, lng: originLng },
    destination: { lat: destLat, lng: destLng },
    distanceMiles,
  };
}

module.exports = {
  getDistanceAndDurationByCoords,
  getDistanceAndDurationByCoordsWithRetry,
  getAirDistanceByCoords,
};
