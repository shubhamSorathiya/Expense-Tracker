/**
 * Paisa Track — Google Sheets sync bridge
 * ---------------------------------------
 * Paste this into Extensions → Apps Script on the Sheet you want to sync to,
 * set SECRET below, then Deploy → New deployment → Web app
 *   Execute as:      Me
 *   Who has access:  Anyone
 * and paste the resulting /exec URL into the app's Settings.
 *
 * The app sends Content-Type: text/plain on purpose. That keeps the request
 * "simple" in CORS terms so the browser skips the preflight OPTIONS call,
 * which Apps Script web apps cannot answer. The body is still JSON.
 *
 * Two tabs are created automatically. Columns A–H are for you to read; the
 * underscore-prefixed columns after them are the exact values the app reads
 * back, so edit those at your peril (and see README: the app treats this
 * Sheet as its own, so hand-typed rows are not imported).
 */

/** CHANGE THIS. Must match the secret you paste into the app. */
var SECRET = 'change-me';

var PROTOCOL_VERSION = 1;

var RECORD_HEADERS = [
  'id', 'date', 'type', 'amount', 'description', 'collection', 'deleted', 'updated',
  '_collection_id', '_amount_minor', '_occurred_at', '_created_at', '_updated_at', '_type',
];

var COLLECTION_HEADERS = [
  'id', 'name', 'icon', 'color', 'kind', 'deleted', 'updated',
  '_sort_order', '_created_at', '_updated_at',
];

// ---------------------------------------------------------------------------

function doGet() {
  // Health check only — never returns data, so the URL alone leaks nothing.
  return json_({
    ok: true,
    op: 'health',
    message: 'Paisa Track sync endpoint is running.',
    v: PROTOCOL_VERSION,
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    return json_({ ok: false, error: 'The Sheet is busy. Try again in a moment.', code: 'busy' });
  }

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return json_({ ok: false, error: 'Empty request.', code: 'bad_request' });
    }

    var body;
    try {
      body = JSON.parse(e.postData.contents);
    } catch (err) {
      return json_({ ok: false, error: 'Request body was not valid JSON.', code: 'bad_request' });
    }

    if (SECRET === 'change-me' || !SECRET) {
      return json_({
        ok: false,
        error: 'The script still has its placeholder secret. Edit SECRET in Apps Script.',
        code: 'secret_not_set',
      });
    }
    if (body.secret !== SECRET) {
      return json_({ ok: false, error: 'Wrong sync secret.', code: 'unauthorized' });
    }
    if (body.v !== PROTOCOL_VERSION) {
      return json_({
        ok: false,
        error: 'This script is version ' + PROTOCOL_VERSION + ' but the app sent ' + body.v + '. Update whichever is older.',
        code: 'version_mismatch',
      });
    }

    switch (body.op) {
      case 'ping': return json_(ping_());
      case 'push': return json_(push_(body));
      case 'pull': return json_(pull_(body));
      default:
        return json_({ ok: false, error: 'Unknown operation: ' + body.op, code: 'bad_request' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err), code: 'server_error' });
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------

function ping_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    ok: true,
    op: 'ping',
    server_time: Date.now(),
    sheet_name: ss.getName(),
    counts: {
      records: Math.max(0, sheet_('Records', RECORD_HEADERS).getLastRow() - 1),
      collections: Math.max(0, sheet_('Collections', COLLECTION_HEADERS).getLastRow() - 1),
    },
  };
}

function push_(body) {
  var written = { records: 0, collections: 0, deletions: 0 };

  written.collections = upsert_(
    sheet_('Collections', COLLECTION_HEADERS),
    COLLECTION_HEADERS.length,
    body.collections || [],
    collectionRow_
  );

  // Records carry only a collection_id. Resolve names here so column F is
  // readable, rather than making the app send a field it does not own.
  var names = collectionNames_();
  written.records = upsert_(
    sheet_('Records', RECORD_HEADERS),
    RECORD_HEADERS.length,
    body.records || [],
    function (r) { return recordRow_(r, names); }
  );

  written.deletions = applyDeletions_(body.deletions || []);

  return { ok: true, op: 'push', server_time: Date.now(), written: written };
}

function pull_(body) {
  var since = Number(body.since) || 0;
  var out = { ok: true, op: 'pull', server_time: Date.now(), records: [], collections: [], deletions: [] };

  readRows_(sheet_('Collections', COLLECTION_HEADERS)).forEach(function (r) {
    var updated = Number(r[9]);
    if (!r[0] || !updated || updated < since) return;
    if (isTrue_(r[5])) {
      out.deletions.push({ entity: 'collection', entity_id: String(r[0]), deleted_at: updated });
    } else {
      out.collections.push({
        id: String(r[0]),
        name: String(r[1]),
        icon: String(r[2]),
        color: String(r[3]),
        kind: String(r[4]) === 'prebuilt' ? 'prebuilt' : 'owned',
        sort_order: Number(r[7]) || 0,
        created_at: Number(r[8]) || updated,
        updated_at: updated,
      });
    }
  });

  readRows_(sheet_('Records', RECORD_HEADERS)).forEach(function (r) {
    var updated = Number(r[12]);
    if (!r[0] || !updated || updated < since) return;
    if (isTrue_(r[6])) {
      out.deletions.push({ entity: 'record', entity_id: String(r[0]), deleted_at: updated });
    } else {
      out.records.push({
        id: String(r[0]),
        collection_id: String(r[8]),
        type: String(r[13]) === 'in' ? 'in' : 'out',
        amount_minor: Number(r[9]) || 0,
        description: String(r[4]),
        occurred_at: Number(r[10]) || updated,
        created_at: Number(r[11]) || updated,
        updated_at: updated,
      });
    }
  });

  return out;
}

// ---------------------------------------------------------------------------

/**
 * Write rows by id: existing ids are updated in place, new ones are collected
 * and appended in a single call. A first sync of several hundred records is
 * therefore one append, and a routine sync is a handful of single-row writes.
 */
function upsert_(sheet, width, items, toRow) {
  if (!items.length) return 0;

  var index = idIndex_(sheet);
  var appends = [];
  var count = 0;

  for (var i = 0; i < items.length; i++) {
    var row = toRow(items[i]);
    var at = index[String(items[i].id)];
    if (at && at > 0) {
      sheet.getRange(at, 1, 1, width).setValues([row]);
    } else {
      appends.push(row);
      index[String(items[i].id)] = -1; // guard against duplicates inside one batch
    }
    count++;
  }

  if (appends.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, appends.length, width).setValues(appends);
  }
  return count;
}

/**
 * A deletion marks the existing row rather than removing it, so you can still
 * see what was deleted and when — and so a pull can tell other devices.
 */
function applyDeletions_(deletions) {
  if (!deletions.length) return 0;

  var sheets = {
    record: { sheet: sheet_('Records', RECORD_HEADERS), deletedCol: 7, updatedCol: 8, stampCol: 13, width: RECORD_HEADERS.length },
    collection: { sheet: sheet_('Collections', COLLECTION_HEADERS), deletedCol: 6, updatedCol: 7, stampCol: 10, width: COLLECTION_HEADERS.length },
  };
  var indexes = { record: idIndex_(sheets.record.sheet), collection: idIndex_(sheets.collection.sheet) };
  var pending = { record: [], collection: [] };
  var count = 0;

  for (var i = 0; i < deletions.length; i++) {
    var d = deletions[i];
    var cfg = sheets[d.entity];
    if (!cfg) continue;

    var at = indexes[d.entity][String(d.entity_id)];
    if (at && at > 0) {
      cfg.sheet.getRange(at, cfg.deletedCol).setValue(true);
      cfg.sheet.getRange(at, cfg.updatedCol).setValue(stamp_(d.deleted_at));
      cfg.sheet.getRange(at, cfg.stampCol).setValue(d.deleted_at);
    } else {
      // Deleted before it ever reached the Sheet: record the fact anyway, so
      // another device that does have the row learns to drop it.
      var stub = new Array(cfg.width).fill('');
      stub[0] = d.entity_id;
      stub[cfg.deletedCol - 1] = true;
      stub[cfg.updatedCol - 1] = stamp_(d.deleted_at);
      stub[cfg.stampCol - 1] = d.deleted_at;
      pending[d.entity].push(stub);
      indexes[d.entity][String(d.entity_id)] = -1;
    }
    count++;
  }

  ['record', 'collection'].forEach(function (k) {
    if (pending[k].length) {
      var cfg = sheets[k];
      cfg.sheet.getRange(cfg.sheet.getLastRow() + 1, 1, pending[k].length, cfg.width).setValues(pending[k]);
    }
  });

  return count;
}

// ---------------------------------------------------------------------------

function collectionNames_() {
  var map = {};
  readRows_(sheet_('Collections', COLLECTION_HEADERS)).forEach(function (row) {
    if (row[0]) map[String(row[0])] = String(row[1] || '');
  });
  return map;
}

function recordRow_(r, names) {
  var rupees = (Number(r.amount_minor) || 0) / 100;
  return [
    r.id,
    stamp_(r.occurred_at),
    r.type === 'in' ? 'Cash In' : 'Cash Out',
    r.type === 'in' ? rupees : -rupees, // signed so SUM() over the column is the net
    r.description,
    (names && names[String(r.collection_id)]) || r.collection_id,
    false,
    stamp_(r.updated_at),
    r.collection_id,
    Number(r.amount_minor) || 0,
    Number(r.occurred_at) || 0,
    Number(r.created_at) || 0,
    Number(r.updated_at) || 0,
    r.type,
  ];
}

function collectionRow_(c) {
  return [
    c.id,
    c.name,
    c.icon,
    c.color,
    c.kind,
    false,
    stamp_(c.updated_at),
    Number(c.sort_order) || 0,
    Number(c.created_at) || 0,
    Number(c.updated_at) || 0,
  ];
}

function sheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    // The machine columns are for the app, not for reading.
    var firstMachine = headers.indexOf('_collection_id') >= 0
      ? headers.indexOf('_collection_id') + 1
      : headers.indexOf('_sort_order') + 1;
    if (firstMachine > 0) {
      sheet.hideColumns(firstMachine, headers.length - firstMachine + 1);
    }
  }
  return sheet;
}

function readRows_(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues();
}

/** id -> 1-based row number, read from column A alone to keep it cheap. */
function idIndex_(sheet) {
  var last = sheet.getLastRow();
  var index = {};
  if (last < 2) return index;
  var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i][0];
    if (id) index[String(id)] = i + 2;
  }
  return index;
}

function stamp_(ms) {
  var n = Number(ms);
  if (!n) return '';
  return Utilities.formatDate(
    new Date(n),
    SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(),
    'yyyy-MM-dd HH:mm'
  );
}

function isTrue_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
