const getPrakrutiResult = (req, res) => {
    // Example placeholder logic for Prakruti detection
    const { assessmentData } = req.body;
    if (!assessmentData) {
      return res.status(400).json({ message: 'No assessment data provided' });
    }
  
    // Example: Return a dummy Prakruti result
    const result = { prakruti: 'Vata' };
  
    res.status(200).json(result);
  };
  
  module.exports = { getPrakrutiResult };
  