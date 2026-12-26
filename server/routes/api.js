var request = require('request');
// Keep htmlparser2's table structure: the scraper traverses rows without implicit tbody elements.
var cheerio = require('cheerio/slim');
var _ = require('lodash');
var fs = require('fs');
var gameStatus = require('../lib/gameStatus');

var headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
};

function isLocalGame(id) {
  return id.startsWith('custom_') || id.startsWith('00');
}

// Clues in a local game file: editor games count filled clues, J-Archive exports count the clues present
function localClueCount(id, file) {
  if (id.startsWith('custom_')) {
    return Object.keys(file).filter(function (k) {
      return k.indexOf('clue_') === 0 && file[k] && file[k].clue_text && file[k].correct_response;
    }).length;
  }
  return gameStatus.countClues(_.assign({}, file.J, file.DJ, file.FJ));
}

function exportIndex(req, res, next, isSeasonsList = false) {
  return function (error, response, html) {
    if (!error) {
      var $ = cheerio.load(html), result = [];
      if (isSeasonsList) {
        var customSeason = ['00', 'Custom Games', 'All eternity', '(1 game available)', ''];
        result.push(_.zipObject(['id', 'name', 'description', 'note'], customSeason));
      }
      $('#content table tr').each(function () {
        var data = $(this), row = [];
        data.children().each(function (i, element) {
          if (i == 0) {
            var link = $('a', element).first().attr('href');
            link = link.substring(link.indexOf('=') + 1, link.length)
            row.push(link);
          }
          row.push($(element).text().trim());
        });

        //console.log(row);
        var game = _.zipObject(['id', 'name', 'description', 'note'], row);
        if (!isSeasonsList) {
          // Games already checked (see /api/games/:id/status) carry their status
          var known = gameStatus.cached(game.id);
          if (known) {
            game.game_complete = known.complete;
            game.clues = known.clues;
          }
        }
        result.push(game);
      });

      res.json(result);
    }
    else {
      next(error);
    }
  };
}

function mediaHref(href) {
  return href.replace(/^https?:\/\/(?:(?:www\.)?j-archive\.com|localhost:3000)\/media\//i, '/media/');
}

function mediaLinks($, data) {
  var links = $('a[href]', data);
  if (links.length) return links.map((i, element) => mediaHref($(element).attr('href'))).get();
}

function exportRound($, context, r) {
  var result = {};
  var round = $(r !== 'FJ' ? 'table.round' : 'table.final_round', context);

  // Export categories
  $('tr', round).first().children().each(function (i, element) {
    var data = $(this);
    result[['category', r, i + 1].join('_')] = {
      category_name: $('.category_name', data).text(),
      category_comments: $('.category_comments', data).text(),
      media: mediaLinks($, data)
    };
  });

  // Export clues
  $('.clue_text', round).not('[id$="_r"]').each(function (i, element) {
    var data = $(this);
    var header = data.parent().prev();
    if (r === 'FJ') {
      header = data.parent().parent().parent().parent().prev();
    }

    var link = $('.clue_order_number a', header).attr('href');
    var daily_double = header.find('.clue_value_daily_double').length;

    result[data.attr('id')] = {
      id: link ? link.substring(link.indexOf('=') + 1, link.length) : undefined,
      daily_double: daily_double ? true : undefined,
      triple_stumper: _.includes(data.html(), 'Triple Stumper') || undefined,
      clue_html: data.html(),
      clue_text: data.text(),
      correct_response: header.next().find('.correct_response').text(),
      media: mediaLinks($, data)
    };
  });

  return result;
}

exports.seasons = function (req, res, next) {
  request({
    url: 'https://www.j-archive.com/listseasons.php',
    headers: headers
  }, exportIndex(req, res, next, true));
};

exports.season = function (req, res, next) {
  if (req.params.id === '00') {
    // List custom games
    var gamesPath = 'games/'
    fs.readdir(gamesPath, function (err, items) {
      var games = [];

      for (var i = 0; i < items.length; i++) {
        var customGameLite = {};
        if (items[i] === '.gitkeep') {
          continue;
        }
        var customGame = JSON.parse(fs.readFileSync(gamesPath + items[i], 'utf8'));
        customGameLite.id = customGame.id;
        customGameLite.name = customGame.game_title;
        customGameLite.note = customGame.game_comments;
        customGameLite.description = "No description available";
        customGameLite.clues = localClueCount(String(customGame.id || ''), customGame);
        customGameLite.game_complete = customGameLite.clues === gameStatus.TOTAL_CLUES;
        games.push(customGameLite);
      }
      res.json(games);
    });

  } else {
    request({
      url: 'https://www.j-archive.com/showseason.php?season=' + req.params.id,
      headers: headers
    }, exportIndex(req, res, next, false));
  }
}

exports.game = function (req, res, next) {
  if (req.params.id.startsWith('custom_') || req.params.id.startsWith('00')) {
    fs.readFile('games/' + req.params.id + '.json', 'utf8', function (err, data) {
      if (err) {
        next(err);
      }
      else {
        var file = JSON.parse(data);

        if (req.params.id.startsWith('custom_')) {
          // Custom game format is already in the correct structure
          res.json(file);
          return;
        }

        var result = {
          id: req.params.id,
          game_title: file.title,
          game_comments: file.comments,
          game_complete: false,
        };

        result = _.assign(result, file.J, file.DJ, file.FJ);

        result.game_complete = _.countBy(_.keys(result), function (n) {
          return n.split('_')[0];
        }).clue === (30 + 30 + 1);

        var clueCounts = _.countBy(_.keys(result), function (n) {
          return n.split('_').slice(0, 3).join('_');
        });

        _.forEach(result, function (n, key) {
          if (Array.isArray(n?.media)) n.media = n.media.filter(href => typeof href === 'string').map(mediaHref);
          if (_.startsWith(key, 'category')) {
            n.clue_count = clueCounts[key.replace('category', 'clue')];
          }
        });

        res.json(result);
      }
    });
  } else {
    fetchArchiveGame(req.params.id, function (error, result) {
      if (error) return next(error);
      gameStatus.record(req.params.id, gameStatus.countClues(result));
      res.json(result);
    });
  }
}

// Fetch and parse one J-Archive game page
function fetchArchiveGame(id, cb) {
  request({
    url: 'https://www.j-archive.com/showgame.php?game_id=' + id,
    headers: headers,
    timeout: 20000
  }, function (error, response, html) {
    if (error) return cb(error);
    var $ = cheerio.load(html);

    var result = {
      id: id,
      game_title: $('#game_title').text(),
      game_comments: $('#game_comments').text(),
      game_complete: false
    };

    _.assign(result,
      exportRound($, $('#jeopardy_round'), 'J'),
      exportRound($, $('#double_jeopardy_round'), 'DJ'),
      exportRound($, $('#final_jeopardy_round'), 'FJ'));

    result.game_complete = _.countBy(_.keys(result), function (n) {
      return n.split('_')[0];
    }).clue === (30 + 30 + 1);

    var clueCounts = _.countBy(_.keys(result), function (n) {
      return n.split('_').slice(0, 3).join('_');
    });

    _.forEach(result, function (n, key) {
      if (_.startsWith(key, 'category')) {
        n.clue_count = clueCounts[key.replace('category', 'clue')];
      }
    });

    cb(null, result);
  });
}

/*
 * GET /api/games/:id/status -> { id, game_complete, clues, total }
 * Local games are counted from their file. J-Archive games are fetched lazily, one at a time, and cached
 * (see server/lib/gameStatus.js); 429 means the check queue is full, so try again later.
 */
exports.gameStatus = function (req, res) {
  var id = String(req.params.id);
  var reply = function (clues) {
    res.json({ id: id, game_complete: clues === gameStatus.TOTAL_CLUES, clues: clues, total: gameStatus.TOTAL_CLUES });
  };

  if (isLocalGame(id)) {
    if (!/^[\w-]+$/.test(id)) return res.status(400).json({ error: 'Invalid game id' });
    fs.readFile('games/' + id + '.json', 'utf8', function (err, data) {
      if (err) return res.status(404).json({ error: 'Game not found' });
      try {
        reply(localClueCount(id, JSON.parse(data)));
      } catch (e) {
        res.status(500).json({ error: 'Could not read the game file' });
      }
    });
    return;
  }

  if (!/^\d+$/.test(id)) return res.status(400).json({ error: 'Invalid game id' });
  gameStatus.check(id, fetchArchiveGame).then(function (status) {
    reply(status.clues);
  }, function (err) {
    if (err.status === 429) res.set('Retry-After', '5');
    res.status(err.status || 502).json({ error: err.message || 'Could not check the game' });
  });
};

// Handler for saving custom games
exports.saveGame = function (req, res, next) {
  try {
    var game = req.body;

    // Generate ID if not provided
    if (!game.id || (!game.id.startsWith('custom_') && !game.id.startsWith('00'))) {
      game.id = 'custom_' + new Date().getTime();
    }

    // Ensure the games directory exists
    if (!fs.existsSync('games')) {
      fs.mkdirSync('games');
    }

    // Save the game to file
    fs.writeFileSync('games/' + game.id + '.json', JSON.stringify(game, null, 2));

    res.json({ success: true, id: game.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Handler for deleting custom games
exports.deleteGame = function (req, res, next) {
  try {
    var gameId = req.params.id;

    // Only allow deletion of custom games
    if (!gameId.startsWith('custom_') && !gameId.startsWith('00')) {
      return res.status(403).json({ error: 'Can only delete custom games' });
    }

    var filePath = 'games/' + gameId + '.json';

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Game not found' });
    }

    // Delete the file
    fs.unlinkSync(filePath);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
