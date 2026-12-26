var httpProxy = require('http-proxy');
var proxy = httpProxy.createProxyServer({
  target: 'https://www.j-archive.com/',
  changeOrigin: true
});

module.exports = function (req, res) {
  delete req.headers.referer;
  proxy.web(req, res, function (error) {
    console.error('J! Archive media proxy failed:', error.message);
    if (res.headersSent) return res.destroy(error);
    res.sendStatus(502);
  });
};
