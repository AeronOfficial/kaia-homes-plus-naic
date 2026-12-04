const ORIGIN = [120.824356, 14.267427];

const DESTINATIONS = {
  "Naic Doctors Hospital": [120.77118, 14.31462],
  "CvSU Naic Campus": [120.75401, 14.32292],
  "WalterMart Naic": [120.78012, 14.32003],
  "Naic Jeepney Terminal": [120.77060, 14.32186],

  "Palangue 2 Elementary School": [120.82048, 14.27118],
  "Palangue 3 Elementary School": [120.82990, 14.26196],
  "Naic Integrated National High School": [120.794362, 14.295348],
  "Palangue 2 & 3 Barangay Hall": [120.819328, 14.272938],
  "Fortune King Central Mart": [120.77203, 14.32195],
  "Naic Public Market": [120.768016, 14.319963],
  "Naic Municipal Hall": [120.77128, 14.32271],
  "Torres Farm and Resort": [120.79629, 14.31671],
  "Immaculate Conception Church": [120.76431, 14.32006]
};

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  const destination = req.query.destination;

  if (
    typeof destination !== "string" ||
    !Object.hasOwn(DESTINATIONS, destination)
  ) {
    return res.status(400).json({
      error: "Invalid destination."
    });
  }

  const apiKey = process.env.ORS_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      error: "Routing API is not configured."
    });
  }

  try {
    const response = await fetch(
      "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson",
      {
        method: "POST",
        headers: {
          "Authorization": apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          coordinates: [
            ORIGIN,
            DESTINATIONS[destination]
          ],
          instructions: false
        }),
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {
      throw new Error(
        "Routing service returned " + response.status
      );
    }

    const data = await response.json();
    const route = data.features?.[0];
    const summary = route?.properties?.summary;

    if (
      !route?.geometry ||
      !Number.isFinite(summary?.distance) ||
      !Number.isFinite(summary?.duration)
    ) {
      throw new Error("No valid route found.");
    }

    return res.status(200).json({
      geometry: route.geometry,
      distance: summary.distance,
      duration: summary.duration
    });

  } catch (error) {
    console.error("Kaia routing error:", error.message);

    return res.status(502).json({
      error: "Driving route temporarily unavailable."
    });
  }
};
