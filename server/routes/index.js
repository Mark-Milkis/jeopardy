exports.index = function(req, res){
  res.send('<h1>Jeopardy Pro v2</h1><p>This server provides API endpoints. Use the React frontend at <a href="http://localhost:5173">http://localhost:5173</a> (run <code>cd client/src && npm run dev</code>)</p>');
};

exports.partials = function (req, res) {
  res.status(404).send('Partials are no longer served. Use the React frontend at http://localhost:5173');
};
