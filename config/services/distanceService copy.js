const axios = require("axios");

/**
 * Geocode an address to lat/lon using Nominatim (OpenStreetMap)
 */
async function geocodeAddress(address) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    address
  )}`;
  const response = await axios.get(url, {
    headers: { "User-Agent": "delivery-app" }, // required by Nominatim
  });

  if (response.data.length === 0) {
    throw new Error(`Address not found: ${address}`);
  }

  return {
    lat: parseFloat(response.data[0].lat),
    lon: parseFloat(response.data[0].lon),
  };
}

/**
 * Get driving distance & duration (ETA) between two addresses
 * Uses OSRM routing (OpenStreetMap data)
 */
async function getDistanceAndDuration(originAddress, destinationAddress) {
  try {
    // const origin = await geocodeAddress(originAddress);
    // const destination = await geocodeAddress(destinationAddress);

    // const url = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=false`;
    const url = `https://router.project-osrm.org/route/v1/driving/76.689669,30.697167;76.778755,30.724583?overview=false`;
    const response = await axios.get(url);

    if (!response.data.routes || response.data.routes.length === 0) {
      throw new Error("No route found between locations");
    }

    const route = response.data.routes[0];
    const distanceKm = route.distance / 1000; // meters → km
    const durationMin = route.duration / 60; // seconds → minutes

    return {
    //   origin,
    //   destination,
      distanceKm: parseFloat(distanceKm.toFixed(2)),
      durationMin: parseFloat(durationMin.toFixed(1)),
    };
  } catch (error) {
    console.error("Error in getDistanceAndDuration:", error.message);
    throw new Error("Failed to calculate distance and duration");
  }
}

module.exports = {
  getDistanceAndDuration,
};
