const searchBooks = (req, res) => {
    const { query } = req.query;
    if (!query) {
      return res.status(400).json({ message: 'Search query is required' });
    }
  
    // Example: Return a dummy search result
    const result = [{ book: 'Ayurveda Text 1', section: 'Vata Chapter', content: '...' }];
    
    res.status(200).json(result);
  };
  
  module.exports = { searchBooks };

  