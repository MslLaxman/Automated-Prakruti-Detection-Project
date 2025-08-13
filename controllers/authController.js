const { Practitioner } = require("../models/practitioner"); // Assuming you have a Practitioner model
const { Faculty } = require("../models/faculty"); // Assuming you have a Faculty model for faculty details

// Faculty login functionality
exports.facultyLogin = (req, res) => {
  const { username, password } = req.body;

  // Log the incoming data for debugging purposes
  console.log("Faculty Login Attempt: ", { username, password });

  // Check if the credentials match the predefined 'admin' credentials
  if (username === "admin" && password === "admin") {
    // If the credentials match, send a success response
    res.redirect("/facultydash.html"); // Redirect to faculty dashboard
  } else {
    // Log an error message to the server log
    console.log("Invalid faculty credentials");
    // Send back an error message
    res.status(401).send("Invalid faculty credentials");
  }
};
