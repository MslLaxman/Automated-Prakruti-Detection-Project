// Import dependencies
const express = require("express");
const path = require("path");
const fs = require("fs");
const pdfParse = require("pdf-parse");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const bodyParser = require("body-parser");
const uniqid = require("uniqid");
const session = require("express-session");
dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;


// Middleware setup
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set("view engine", "ejs");


// MongoDB connection setup
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected successfully'))
  .catch((err) => console.error('MongoDB connection error:', err));
const practitionerSchema = new mongoose.Schema({
  username: { type: String, unique: true },
  password: String,
  name: String,
  email: String,
  phone: String,
  address: String,
});

const Practitioner = mongoose.model("Practitioner", practitionerSchema);

const facultySchema = new mongoose.Schema({
  username: String,
  password: String,
});

const Faculty = mongoose.model("Faculty", facultySchema);

const answerSchema = new mongoose.Schema({
  name: String,
  age: String,
  gender: String,
  birthplace: String,
  prakirtimajor: String,
  prakirtiminor: String,
  answers: [String],
  referenceid: String,
});

const Answer = mongoose.model("Answer", answerSchema);

// Session handling
app.use(session({
  secret: 'your-secret-key',
  resave: false,
  saveUninitialized: true,
}));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));


// Serve registration page
app.get("/register", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "register-practitioner.html"));
});

// Handle practitioner registration
app.post("/register", async (req, res) => {
  const { username, password, name, email, phone, address } = req.body;

  try {
    // Check if practitioner already exists
    const existingPractitioner = await Practitioner.findOne({ username });
    if (existingPractitioner) {
      return res.status(400).send("Username already taken. Please choose another one.");
    }

    // Create a new practitioner document
    const newPractitioner = new Practitioner({
      username,
      password,
      name,
      email,
      phone,
      address,
    });

    // Save the practitioner data to MongoDB
    await newPractitioner.save();

    // Redirect to success page or practitioner dashboard
    res.redirect("/success"); // You can modify this path as per your requirement
  } catch (error) {
    console.error("Error during registration:", error);
    res.status(500).send("There was an error during registration. Please try again.");
  }
});

app.get('/api/practitioners', async (req, res) => {
  try {
    const practitioners = await Practitioner.find();
    res.json(practitioners);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API to update practitioner by ID
app.put('/api/practitioners/:id', async (req, res) => {
  try {
    const updatedPractitioner = await Practitioner.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    res.json(updatedPractitioner);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API to delete practitioner by ID
app.delete('/api/practitioners/:id', async (req, res) => {
  try {
    await Practitioner.findByIdAndDelete(req.params.id);
    res.json({ message: 'Practitioner deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Success page after registration
app.get("/success", (req, res) => {
  res.send("<h1>Registration Successful! Welcome!</h1>");
});

// Practitioner Limit (500 practitioners)
const practitionerLimit = 500;

// Serve HTML files
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "index.html"));
});

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "login.html"));
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (username === "admin" && password === "admin") {
    res.redirect("/dashboard");
  } else {
    res.status(401).send("Invalid credentials! Please try again.");
  }
});

// Practitioner Login Route
app.get("/practitioner/login", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "practitioner-login.html"));
});

app.post("/practitioner/login", async (req, res) => {
  const { username, password } = req.body;

  // Verify if practitioner exists
  const practitioner = await Practitioner.findOne({ username, password });
  if (practitioner) {
    req.session.user = { role: "practitioner", username };
    res.redirect("/practitioner/dashboard");
  } else {
    res.status(401).send("Invalid credentials! Please try again.");
  }
});

app.get("/practitioner/dashboard", (req, res) => {
  if (!req.session.user || req.session.user.role !== "practitioner") {
    return res.redirect("/practitioner/login");
  }
  res.sendFile(path.join(__dirname, "views", "dashboard.html"));
});

// Faculty Login Route
app.get("/faculty/login", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "faculty-login.html"));
});

app.post("/faculty/login", (req, res) => {
  const { username, password } = req.body;

  // Faculty login with predefined credentials
  if (username === "admin" && password === "admin") {
    req.session.user = { role: "faculty", username };
    res.redirect("/faculty/dashboard");
  } else {
    res.status(401).send("Invalid credentials! Please try again.");
  }
});

app.get("/faculty/dashboard", (req, res) => {
  if (!req.session.user || req.session.user.role !== "faculty") {
    return res.redirect("/faculty/login");
  }
  res.sendFile(path.join(__dirname, "views", "faculty-dashboard.html"));
});

// Register Practitioner Route (for faculty)
app.get("/faculty/register-practitioner", (req, res) => {
  if (!req.session.user || req.session.user.role !== "faculty") {
    return res.redirect("/faculty/login");
  }
  res.sendFile(path.join(__dirname, "views", "register-practitioner.html"));
});

app.post("/faculty/register-practitioner", async (req, res) => {
  if (!req.session.user || req.session.user.role !== "faculty") {
    return res.status(401).send("Unauthorized access");
  }

  const practitionerCount = await Practitioner.countDocuments();
  if (practitionerCount >= practitionerLimit) {
    return res.status(400).send("Practitioner limit reached. Cannot register more practitioners.");
  }

  const { username, password } = req.body;
  const newPractitioner = new Practitioner({ username, password });
  await newPractitioner.save();

  res.redirect("/faculty/dashboard");
});

// Faculty Dashboard - Managing Practitioner Data
app.get("/faculty/manage-practitioners", (req, res) => {
  if (!req.session.user || req.session.user.role !== "faculty") {
    return res.redirect("/faculty/login");
  }

  Practitioner.find({}, (err, practitioners) => {
    if (err) {
      res.status(500).send("Error fetching practitioners.");
    } else {
      res.render("manage-practitioners", { practitioners });
    }
  });
});

app.get("/register", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "register-practitioner.html"));
});


// Serve the Prakruti Detection page
app.get("/prakruti-detection", (req, res) => {
  res.render("index");
});

app.get("/book-references", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "book-references.html"));
});

app.get('/questions', (req, res) => {
  res.render('questions', { nextPage: 1, Questions: questions.slice(0, 14) });
});

app.get('/history', (req, res) => {
  res.render('searchRefID');
});


// Session-based questionnaire feature
app.post('/submit-responses', async (req, res) => {
  const page = parseInt(req.query.page, 10);
  let ansArray = req.session.answers || [];

  // Function to add all answers from the request body to the session answer array
  const addValuesToArray = (obj) => {
    Object.entries(obj).forEach(([key, value]) => {
      if (key !== 'name') { // Avoid pushing the name field into the answers array
        ansArray.push(value);
      }
    });
  };

  const { section, startIndex, endIndex } = getQuestionsByPage(page);

  if (section) {
    addValuesToArray(req.body);
    const subsetOfQuestions = questions.slice(startIndex, endIndex + 1);
    req.session.answers = ansArray;

    if (page === 6) {
      const mostUsed = calculateMostUsedAnswer(ansArray);
      const referenceId = uniqid(); // Unique reference ID

      try {
        // Save the result to the database
        const newAnswer = new Answer({
          name: req.body.name,
          prakirtimajor: mostUsed[0],
          prakirtiminor: mostUsed[1],
          answers: ansArray,
          referenceid: referenceId
        });

        await newAnswer.save(); // Save the document

        res.render('submitform', {
          ReferenceID: referenceId,
          name: req.body.name,
          prakirtiMajor: mostUsed[0],
          prakirtiMinor: mostUsed[1],
        });
      } catch (error) {
        console.error("Error saving answer:", error);
        res.status(500).send("Error saving your responses. Please try again.");
      }

    } else {
      res.render('questions', { Questions: subsetOfQuestions, section, nextPage: page + 1 });
    }
  } else {
    res.redirect('/questions');
  }
});

// Reference ID search feature
app.post("/searchHistory", async (req, res) => {
  const referenceid = req.body.referenceId;
  try {
    const result = await Answer.findOne({ referenceid: referenceid });
    if (result) {
      res.render("searchRefID", {
        ReferenceID: referenceid,
        name: result.name,
        prakirtiMajor: result.prakirtimajor,
        prakirtiMinor: result.prakirtiminor,
      });
    } else {
      res.render("searchRefID", { errorMessage: "Reference ID not found" });
    }
  } catch (error) {
    res.render("searchRefID", { errorMessage: "An error occurred while processing your request" });
  }
});

// Helper functions for handling questions and answers
const getQuestionsByPage = (page) => {
  let section, startIndex, endIndex;
  switch (page) {
    case 1: section = 'Physical appearance and health'; startIndex = 0; endIndex = 14; break;
    case 2: section = 'Sleep pattern and energy levels'; startIndex = 15; endIndex = 16; break;
    case 3: section = 'Diet, appetite, and type of food'; startIndex = 17; endIndex = 21; break;
    case 4: section = 'Personality, communication skills'; startIndex = 22; endIndex = 28; break;
    case 5: section = 'Preferred type of weather'; startIndex = 29; endIndex = 29; break;
    case 6: section = 'Questions for data collection'; startIndex = 30; endIndex = 39; break;
    default: return null;
  }
  return { section, startIndex, endIndex };
};

const calculateMostUsedAnswer = (answers) => {
  const options = answers.filter(item => ['Vata', 'Pitta', 'Kapha'].includes(item));
  const counts = options.reduce((acc, option) => {
    acc[option] = (acc[option] || 0) + 1;
    return acc;
  }, {});
  const sortedOptions = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  return [sortedOptions[0], sortedOptions[1]];
};


// Function to save answers to DB (MongoDB)
async function saveAnswerToDB(ansArray, mostUsed) {
  try {
    const referenceId = uniqid();

    console.log("Answers Array:", ansArray);
    console.log("Most Used:", mostUsed);

    const newAnswer = new Answer({
      name: ansArray[0],
      age: ansArray[1],
      gender: ansArray[2],
      birthplace: ansArray[3],
      prakirtimajor: mostUsed[0],
      prakirtiminor: mostUsed[1],
      answers: ansArray,
      referenceid: referenceId
    });

    await newAnswer.save();
    console.log('Data saved successfully:', newAnswer);

    return referenceId;
  } catch (error) {
    console.error('Error saving data:', error);
    throw error;
  }
}

app.post("/searchRId", async (req, res) => {
    const referenceid = req.body.referenceId.trim();
    console.log("Received Reference ID:", referenceid);

    try {
        const result = await Answer.findOne({ referenceid: { $regex: new RegExp("^" + referenceid + "$", "i") } });

        if (result) {
            console.log("MongoDB Query Result:", result);

            res.render("searchRefID", {
                ReferenceID: result.referenceid,
                name: result.name || "Not Available",
                prakirtiMajor: result.prakirtimajor || "Not Available",
                prakirtiMinor: result.prakirtiminor || "Not Available",
                answers: result.answers || [],  // Pass answers data to EJS
                errorMessage: null
            });
        } else {
            console.log("Reference ID not found.");
            res.render("searchRefID", { ReferenceID: null, name: null, prakirtiMajor: null, prakirtiMinor: null, answers: [], errorMessage: "Reference ID Not Found!" });
        }
    } catch (error) {
        console.error("Error fetching data:", error);
        res.render("searchRefID", { ReferenceID: null, name: null, prakirtiMajor: null, prakirtiMinor: null, answers: [], errorMessage: "An error occurred. Try again!" });
    }
});

// Search books feature
app.post("/search", async (req, res) => {
  const query = req.body.query.toLowerCase();
  const selectedCategory = req.body.category; // Get the selected category
  const results = { books: [], snippets: [] };


  // List of books with corresponding file names
  const booksList = [
    { title: "Ayurveda: The Science of Life (COMMON COMPLICATED DISEASES)", file: "ved(1).pdf", category: "common" },
    { title: "Ayurveda and Marma Therapy: Energy Points in Yogic Healing", file: "ved(3).pdf", category: "healing" },
    { title: "Ayurveda and Panchakarma: The Science of Healing and Rejuvenation", file: "ved(4).pdf", category: "healing" },
    { title: "Ayurveda Beginner's Guide", file: "ved(5).pdf", category: "clinical" },
    { title: "Ayurveda For All: Effective Ayurvedic Self Cure for Common and Chronic Ailments", file: "ved(6).pdf", category: "common" },
    { title: "Ayurveda For Dummies", file: "ved(7).pdf", category: "clinical" },
    { title: "Ayurveda in the Age of Biomedicine: Discursive Asymmetries and Counter-Strategies", file: "ved(8).pdf", category: "research" },
    { title: "Ayurveda Made Modern: Political Histories of Indigenous Medicine in North India, 1900–1955", file: "ved(9).pdf", category: "history" },
    { title: "Ayurveda: The Divine Science of Life", file: "ved(10).pdf", category: "textbooks" },
    { title: "The Contemporary Call for Globalization of Ayurveda- Genuine or Fake?", file: "ved(11).pdf", category: "research" },
    { title: "Ayurveda: Asian Secrets of Wellness, Beauty and Balance", file: "ved(12).pdf", category: "lifestyle" },
    { title: "Ayurvedic Healing: Contemporary Maharishi Ayurveda Medicine and Science", file: "ved(15).pdf", category: "clinical" },
    { title: "Ayurvedic Medicine: The Principles of Traditional Practice", file: "ved(16).pdf", category: "textbooks" },
    { title: "Ayurvedic Science of Food and Nutrition", file: "ved(17).pdf", category: "nutrition" },
    { title: "Clinical Studies of Certain Ayurvedic Formulations in the Management of Paraplegia (Pangu)", file: "ved(18).pdf", category: "clinical" },
    { title: "Everyday Ayurveda", file: "ved(19).pdf", category: "lifestyle" },
    { title: "Evidence-Based Practice in Complementary and Alternative Medicine", file: "ved(20).pdf", category: "research" },
    { title: "Healing Depression the Mind-Body Way: Creating Happiness through Meditation, Yoga, and Ayurveda", file: "ved(21).pdf", category: "healing" },
    { title: "Heaven's Banquet: Vegetarian Cooking for Lifelong Health the Ayurveda Way", file: "ved(22).pdf", category: "nutrition" },
    { title: "Chemistry, Biochemistry and Ayurveda of Indian Medicinal Plants", file: "ved(23).pdf", category: "clinical" },
    { title: "Integrative Approaches for Health Biomedical Research, Ayurveda and Yoga", file: "ved(24).pdf", category: "research" },
    { title: "Jeevani Ayurveda for Women", file: "ved(25).pdf", category: "women" },
    { title: "Paediatrics in Ayurveda", file: "ved(26).pdf", category: "common" },
    { title: "Practical Ayurveda: Find Out Who You Are and What You Need to Bring Balance to Your Life", file: "ved(27).pdf", category: "lifestyle" },
    { title: "Prakriti: Your Ayurvedic Constitution", file: "ved(28).pdf", category: "clinical" },
    { title: "Scientific Basis for Ayurvedic Therapies", file: "ved(29).pdf", category: "research" },
    { title: "Practice of Ayurveda", file: "ved(30).pdf", category: "textbooks" },
    { title: "Soma in Yoga and Ayurveda: The Power of Rejuvenation and Immortality", file: "ved(31).pdf", category: "healing" },
    { title: "The Ayurveda Encyclopedia", file: "ved(32).pdf", category: "textbooks" },
    { title: "Tao and Dharma: Chinese Medicine and Ayurveda", file: "ved(33).pdf", category: "history" },
    { title: "Textbook of Ayurveda: Fundamental Principles of Ayurveda", file: "ved(34).pdf", category: "textbooks" },
    { title: "The 7 Day Sleep System: Ultimate Vedic Guide to Using Mudras, Yoga and Ayurveda for Curing Insomnia, Other Sleeping Disorders and Helping You Sleep Like a Baby", file: "ved(35).pdf", category: "clinical" },
    { title: "The Ayurveda Way. 108 Practices from the World's Oldest Healing System", file: "ved(36).pdf", category: "lifestyle" },
    { title: "The Body Balance Diet Plan: Lose Excess Weight, Gain Energy and Feel Fantastic with the Science of Ayurveda", file: "ved(37).pdf", category: "nutrition" },
    { title: "The Chopra Center Herbal Handbook: Forty Natural Prescriptions for Perfect Health", file: "ved(38).pdf", category: "healing" },
    { title: "The Complete Book of Ayurvedic Home Remedies", file: "ved(39).pdf", category: "common" },
    { title: "The Easy Ayurveda Cookbook: An Ayurvedic Cookbook to Balance Your Body, Eat Well, and Still Have Time to Live Your Life", file: "ved(40).pdf", category: "nutrition" },
    { title: "The Everyday Ayurveda Cookbook", file: "ved(41).pdf", category: "nutrition" },
    { title: "The Everything Guide to Ayurveda: Improve Your Health, Develop Your Inner Energy, and Find Balance in Your Life", file: "ved(42).pdf", category: "lifestyle" },
    { title: "The Science Behind the Magic of Ayurveda: Clinical Studies on Medicinal Plants Included in the Polyherbal Formulation JVN-8", file: "ved(43).pdf", category: "research" },
    { title: "The Modern Ayurveda: Milestones Beyond the Classical Age", file: "ved(44).pdf", category: "history" },
    { title: "Ayurvedic Management of Select Geriatric Disease Conditions: Treatment Protocols - Guidelines and Costing of Select Geriatric Disorders", file: "ved(45).pdf", category: "women" },
    { title: "The Subtle Body: An Encyclopedia of Your Energetic Anatomy", file: "ved(46).pdf", category: "healing" },
    { title: "The Wheel of Healing with Ayurveda: An Easy Guide to a Healthy Lifestyle", file: "ved(47).pdf", category: "lifestyle" },
    { title: "The Ayurveda Lifestyle - Book 2: 140 Ayurvedic Lessons About Food and Life", file: "ved(48).pdf", category: "lifestyle" },
    { title: "Translational Ayurveda", file: "ved(49).pdf", category: "research" },
    { title: "Well-Mannered Medicine: Medical Ethics and Etiquette in Classical Ayurveda", file: "ved(50).pdf", category: "clinical" },
    { title: "History of Ayurveda", file: "ved(51).pdf", category: "history" },
    { title: "Ayurveda - A Medical Dictionary, Bibliography, and Annotated Research Guide to Internet References", file: "ved(52).pdf", category: "textbooks" },
    { title: "Religious Therapeutics: Body and Health in Yoga, Ayurveda, and Tantra", file: "ved(53).pdf", category: "healing" },
    { title: "An Integrated View of Health and Well-being: Bridging Indian and Western Knowledge", file: "ved(54).pdf", category: "research" },
    { title: "The Modern Ayurvedic Cookbook: Healthful, Healing Recipes for Life", file: "ved(55).pdf", category: "nutrition" },
    { title: "Complementary Medicine for Dummies", file: "ved(56).pdf", category: "common" },
    { title: "The Ayurveda Pharmacopeia of India Part-2 Volume-1", file: "ved(57).pdf", category: "clinical" },
    { title: "The Ayurveda Pharmacopeia of India Part-2 Volume-2", file: "ved(58).pdf", category: "clinical" },
    { title: "The Ayurveda Pharmacopeia of India Part-2 Volume-3", file: "ved(59).pdf", category: "clinical" }
  ];


  const booksDir = path.join(__dirname, 'public', 'pdf');

  // Filter books by selected category (if category is not 'all')
  const filteredBooks = selectedCategory === 'all'
    ? booksList
    : booksList.filter(book => book.category === selectedCategory);

  // Loop through the filtered books and search for the query
  for (const { file, category } of filteredBooks) {
    const bookPath = path.join(booksDir, file);
    if (fs.existsSync(bookPath)) {
      const { text } = await extractTextFromPDF(bookPath);
      if (text.toLowerCase().includes(query)) {
        results.books.push(file);
      }
    }
  }

  // Fetch snippet data for each of the books that matched the query
  for (const bookFile of results.books) {
    const bookPath = path.join(booksDir, bookFile);
    const { text, pageInfo } = await extractTextFromPDF(bookPath);
    const snippet = extractSnippet(text, query);
    results.snippets.push({ book: bookFile, snippet, pageInfo });
  }

  res.json(results); // Send the results as JSON
});
// Helper functions for extracting text and snippets from PDFs
const extractTextFromPDF = async (filePath) => {
  const dataBuffer = fs.readFileSync(filePath);
  const pdfData = await pdfParse(dataBuffer);
  const pageInfo = pdfData.text.split("\n").map((line, index) => {
    const page = Math.floor(index / 30) + 1;
    return { page, text: line };
  });
  return { text: pdfData.text, pageInfo };
};

const extractSnippet = (text, query) => {
  const match = text.toLowerCase().match(new RegExp(`.{0,30}${query}.{0,30}`, "gi"));
  return match ? match[0] : "";
};


// Server start
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});



// Sample questions array
const questions = [
  // Place your existing questions here...
  {
    id: 1,
    text: "How does your eyes look like?",
    options: ["Almond or oval shaped, small sized eyes", "Sharp-edged or penetrating, medium sized eyes", "Round, large and attractive eyes"],
  },
  {
    id: 2,
    text: "What usually your body temperature is?",
    options: ["I tend to run slightly warmer than normal", "My body temperature is generally within the normal range", "I run slightly cooler than the average body temperature. My hands and feet are often cold"],
  },
  {
    id: 3,
    text: "What do your nails look like?",
    options: ["Rough, dry and do not grow much", "They have a slightly glossy, reddish/pinkish appearance", "Long, whitish, strong, and thick nails"],
  },
  {
    id: 4,
    text: "What does your neck look like?",
    options: ["My neck is relatively thin, long and has loose tendons", "My neck is medium in size", "My neck happens to be large and thick"],
  },
  {
    id: 5,
    text: "Your lips are?",
    options: ["Dry, thin, and tend to darken", "Red, soft, and naturally moist lips", "Thick and glossy in appearance"],
  },
  {
    id: 6,
    text: "What does your tongue look like?",
    options: ["My tongue is somewhat fissured (cracked)", "My tongue has a smooth, red texture", "My tongue displays white spots"],
  },
  {
    id: 7,
    text: "Your hands are?",
    options: ["Relatively short.", "Of medium length", "Long and elegant"],
  },
  {
    id: 8,
    text: "How does your forehead look like?",
    options: ["My forehead is relatively small with wrinkles", "My forehead is medium in size with folds", "My forehead is large and broad"],
  },
  {
    id: 9,
    text: "What about your skin health?",
    options: ["My skin tends to be dry, rough and lacking moisture", "I have soft, warm skin that is often balanced", "I have soft, glossy, oily skin that can feel cool to touch."],
  },
  {
    id: 10,
    text: "What's your scalp hair situation?",
    options: ["My hair tends to be stiff, curly, and on the dry side. It can tend to be brittle", "I have scanty hair with a tendency for early baldness and/or premature greying. My hair is mostly straight.", "I am blessed with thick, shiny/glossy, long, and sometimes wavy locks."],
  },
  {
    id: 11,
    text: "What's your body hair situation?",
    options: ["I have scanty body hair", "There are few hairs, and they tend to be brownish", "I am quite hairy with dark, thick, and abundant hair."],
  },
  {
    id: 12,
    text: "How's your pulse?",
    options: ["Irregular and quick", "It is fast-paced, but the volume is less pronounced", "Slow, full-volume pulse"],
  },
  {
    id: 13,
    text: "How your body reacts to diseases?",
    options: ["I tend to be more susceptible to illness", "My resistance is moderate.", "I have a strong immune system"],
  },
  {
    id: 14,
    text: "What is your body perspiration rate?",
    options: ["I do not sweat much", "I sweat easily and sometimes have a strong body odor.", "My perspiration levels are normal and balanced"],
  },
  {
    id: 15,
    text: "What pattern do your teeth and gums display?",
    options: ["My teeth are irregular in alignment and  protruding. I have receding gums.", "I have medium-sized teeth and reddish, normal-sized gums", "I have big, white and strong teeth. I have heavy gums which are visible prominently when I smile."],
  },
  {
    id: 16,
    text: "How's your sleep pattern?",
    options: ["My sleep is often interrupted and not very restful.", "I generally have a normal sleep pattern and I can wake up easily.", "I tend to sleep excessively and deeply."],
  },
  {
    id: 17,
    text: "What is your energy type? (After waking up)",
    options: ["Bursts of energy followed by periods of fatigue.", "Moderate but steady energy throughout the day.", "Steady, enduring energy but tendency towards lethargy."],
  },
  {
    id: 18,
    text: " What are your preferred tastes?",
    options: ["I am very fond of sour, salty and sweet food items.", "I derive pleasure from cherishing food that are mainly sweet, bitter or astringent in taste.", "I relish dishes that are bitter, pungent or astringent in taste."],
  },
  {
    id: 19,
    text: "How often you get thirsty?",
    options: ["The pattern of my thirst is kind of irregular.", "I often feel thirsty and need to consume water frequently.", "I seldom(rarely) feel thirsty and can go on without water for hours."],
  },
  {
    id: 20,
    text: " How you describe your digestion?",
    options: ["I have irregular digestion and find some foods hard to digest.", "My digestion is regular and easy, but may experience heartburn or irritability when meals are missed.", "I often feel drowsy after meals, and my digestions feels heavy; slow digestion."],
  },
  {
    id: 21,
    text: "What impact do your eating habits have on your body weight?",
    options: ["I am naturally slim - it is a challenge to put on weight.", "I maintain a moderate weight - I can easily shed or gain a few pounds.", "I tend to be on the heavier side - weight piles on quickly, and shedding it is tough"],
  },
  {
    id: 22,
    text: "How you describe your appetite and hunger tolerance?",
    options: ["My appetite varies, sometimes it is quite scanty. Sometimes, I might miss a meal and do not seem to remember it either", "I have an excessive appetite and love a good meal. I would really get irritated if I miss a meal.", "I have a slow, steady appetite that does not fluctuate much. However, I do not mind missing a meal sometimes if that is deemed necessary."],
  },
  {
    id: 23,
    text: "How you describe your walking style? (when time is not a constraint and you are alone during the journey)",
    options: ["I walk very quickly with swift, purposeful movements.", "My walking pace is normal and steady.", "I have a slow and deliberate gait when walking."],
  },
  {
    id: 24,
    text: "How do you usually feel in social settings?",
    options: ["I prefer solitude(alone) over large gatherings.", "I thrive in the energy of large groups", "I feel most comfortable in intimate, small gatherings."],
  },
  {
    id: 25,
    text: "What are the the preferred activities you like to do in leisure times?",
    options: ["I love staying physically active", "I exercise to reduce stress and stay balanced.", "I enjoy leisurely like games, movies, and cards."],
  },
  {
    id: 26,
    text: "What kind of body movements do you usually find yourself doing in different situations?",
    options: ["I tend to move legs and shoulders a lot when working", "My body movements are normal and aligned with my tasks.", "I do no have many associated body movements when working."],
  },
  {
    id: 27,
    text: "How you describe your sexual desire?",
    options: ["My sexual desire is on the lower side.", "I have a moderate level of sexual desire", "I have abundant sexual desire and energy."],
  },
  {
    id: 28,
    text: "How do you usually manage your finances?",
    options: ["Tendency to spend money impulsively.", "Tendency to spend mainly on meaningful things and save wisely.", "Tendency to save more and spend cautiously"],
  },
  {
    id: 29,
    text: "What about your memory capacity and recall abilities?",
    options: ["I remember recent events well but struggle with older memories.", "My memory is sharp and quick to recall.", "I have a good long-term memory but I may tend to forget or miss immediate plans and schedules."],
  },
  {
    id: 30,
    text: "What is your preferred type of weather?",
    options: ["I cannot stand the cold - it is not for me.", "I struggle with warmth and prefer cooler temperatures.", "I am adaptable and can handle both cold and warm weather."],
  },
  //Extra questions for data collections.
  {
    id: 31,
    text: "What are your outfit choice(s) ?",
    options: ["Bold colors or statement pieces.", "Loose-fitting clothes for a sense of grounding.", "Prefer more structured clothing that provides definition."],
  },
  {
    id: 32,
    text: " In what form do you include fruits in your diet ?",
    options: ["Eaten fresh as a snack or dessert.", "Blended into smoothies or juices.", "Cooked or baked in dishes.", "Rarely include fruits in my diet."],
  },
  {
    id: 33,
    text: "How often do you consume fermented food items or beverages ?",
    options: ["Daily", "A few times a week", "Rarely", "Never"],
  },
  {
    id: 34,
    text: "How does your diet change when you're stressed or emotionally upset ?",
    options: ["I eat more, especially comfort food.", "I eat less or skip meals.", "I crave sweets or junk food.", "No significant change."],
  },
  {
    id: 35,
    text: "What's your Body Mass Index ?",
    options: ["Less than 17", "17 to 18.5", "18.5 to 25", "25 to 30", "More than 30"],
  },
  {
    id: 36,
    text: "What is your socioeconomic background ?",
    options: ["Grew up in a privileged environment with access to high-quality resources.", "Grew up in a middle-class family with comfortable living conditions", "Grew up in a working-class family with limited financial resources.", "Grew up in a poverty or hardship", "Grew up with significant wealth and privilege."],
  },
  {
    id: 37,
    text: "What is your cultural background ?",
    options: ["Grew up in a culture with a strong emphasis on family and tradition", "Grew up in a culture that values individualism and personal expression.", "Grew up in a multicultural environment with diverse influences.", "Grew up in a religious or spiritual community.", "Grew up in a secular environment."],
  },
  {
    id: 38,
    text: "Regarding the urban or rural area where you grew up...",
    options: ["Grew up in a large city (metropolitan area).", "Grew up in a suburban area.", "Grew up in a small town or village.", "Grew up in a rural area with limited access to urban amenities.", "Grew up on a farm or in a close-knit rural community."],
  },
  {
    id: 39,
    text: "The climate of the area where you grew up...",
    options: ["Tropical Monsoon (Hot & Humid)", "Subtropical (Warm Summers, Mild Winters)", "Tropical wet & Dry (Warm & Humid Summers)", "Arid (Hot & Dry)", "Himalayan (Cold & High Altitude)", "All of the above (Varied climate)"],
  },
  {
    id: 40,
    text: "What is your Blood Group ?",
    options: ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"],
  }

];