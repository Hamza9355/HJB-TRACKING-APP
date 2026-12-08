const mongoose = require('mongoose');

const IccarSyncStateSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: 'iccar'
  },
  lastSyncAt: Date,
  imported: {
    type: Number,
    default: 0
  },
  unchanged: {
    type: Number,
    default: 0
  },
  unmatched: {
    type: Number,
    default: 0
  },
  ambiguous: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('IccarSyncState', IccarSyncStateSchema);
